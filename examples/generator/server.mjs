import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createPrivateKey, createPublicKey, randomUUID } from 'node:crypto';
import QRCode from 'qrcode';
import { issueToken } from './lib/protocol.mjs';

const issuer = 'swiggy.example', kid = 'test-key-01';
const key = createPrivateKey(await readFile(new URL('../../tests/keys/test-private-key.pem', import.meta.url)));
export const metadata = {domain: issuer, display_name: 'Swiggy (simulated)', roles:['issuer'], jwks_uri:`https://${issuer}/.well-known/bharat-last-mile-id.jwks`, versions_supported:[1], token_types_supported:['lmid+jwt']};
export const jwks = {keys:[{...createPublicKey(key).export({format:'jwk'}), kid, use:'sig', alg:'ES256'}]};
export async function generate(input, now = Math.floor(Date.now()/1000)) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(k => !['name','phone','address','unit','units','placeId','issuer'].includes(k))) throw Error('Invalid input.');
  for (const field of ['name','phone','address']) if (typeof input[field] !== 'string' || !input[field].trim()) throw Error(`Enter ${field}.`);
  const name=input.name.trim().normalize('NFC'), address=input.address.trim().normalize('NFC'), phone=input.phone.trim();
  const issuerDomain=input.issuer === undefined ? issuer : input.issuer;
  if (typeof issuerDomain !== 'string' || !/^(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(issuerDomain)) throw Error('Enter a valid lowercase issuer domain, such as swiggy.example.');
  const units=input.units ?? (typeof input.unit === 'string' ? [input.unit] : []);
  if (!Array.isArray(units) || units.length < 1 || units.length > 100 || units.some(unit => typeof unit !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9 ._/#(),+&-]{0,63}$/.test(unit.trim()))) throw Error('Enter 1–100 valid delivery units (each up to 64 permitted characters).');
  if (!/^\+[1-9][0-9]{1,14}$/.test(phone)) throw Error('Enter the phone number in international format, for example +919876543210.');
  if (input.placeId !== undefined && typeof input.placeId !== 'string') throw Error('Invalid Google Place ID.');
  const placeId=(input.placeId ?? '').trim();
  if (placeId.length > 256 || (placeId && /[\s\x00-\x1f]/u.test(placeId))) throw Error('Enter a Google Place ID up to 256 characters, without spaces.');
  const place={address,...(placeId ? {place_ids:[{provider:'google-places',id:placeId}]} : {})};
  const deliveries=units.map(unit=>({ref:randomUUID(),unit:unit.trim()}));
  const make=batch=>{const payload={iss:issuerDomain,iat:now,nbf:now,exp:now+1800,jti:randomUUID(),lmid:{v:1,holder:{name,phone},visit:{place,deliveries:batch}}};return {payload,token:issueToken(payload,key,kid)};};
  const batches=[];let batch=[];
  for (const delivery of deliveries) {
    if (batch.length === 32) {batches.push(make(batch));batch=[];}
    try {make([...batch,delivery]);} catch(error) {
      if (error.code !== 'token_too_large' || batch.length === 0) throw Error('The details do not meet the Level 1 field or size requirements.');
      batches.push(make(batch));batch=[];
      try {make([delivery]);} catch {throw Error('The details exceed the Level 1 size limit for one delivery.');}
    }
    batch.push(delivery);
  }
  if(batch.length) batches.push(make(batch));
  for (const pass of batches) pass.qr=await QRCode.toDataURL([{data:Buffer.from(pass.token,'ascii'),mode:'byte'}],{errorCorrectionLevel:'M',margin:4,scale:6});
  return {...batches[0],passes:batches};
}
const files = {'/':['public/index.html','text/html; charset=utf-8'], '/app.js':['public/app.js','text/javascript; charset=utf-8'], '/style.css':['public/style.css','text/css; charset=utf-8']};
export const server = http.createServer(async (req,res) => {
  res.setHeader('Cache-Control','no-store'); res.setHeader('X-Content-Type-Options','nosniff');
  try {
    if(req.method === 'GET' && req.url === '/.well-known/bharat-last-mile-id') {res.setHeader('Content-Type','application/json'); return res.end(JSON.stringify(metadata));}
    if(req.method === 'GET' && req.url === '/.well-known/bharat-last-mile-id.jwks') {res.setHeader('Content-Type','application/json'); return res.end(JSON.stringify(jwks));}
    if(req.method === 'GET' && files[req.url]) {const [file,type]=files[req.url]; res.setHeader('Content-Type',type); return res.end(await readFile(new URL(file,import.meta.url)));}
    if(req.method === 'POST' && req.url === '/api/pass') {
      let body=''; for await(const chunk of req) {body += chunk; if(Buffer.byteLength(body)>8192) throw Error('Request too large.');}
      const result=await generate(JSON.parse(body)); res.setHeader('Content-Type','application/json'); return res.end(JSON.stringify(result));
    }
    res.writeHead(404); res.end('Not found');
  } catch(error) {res.writeHead(400,{'Content-Type':'application/json'}); res.end(JSON.stringify({error:error instanceof SyntaxError?'Invalid JSON.':error.message}));}
});
if (process.argv[1] && new URL(`file://${process.argv[1]}`).href === import.meta.url) server.listen(55542,'127.0.0.1',()=>console.log('Open http://127.0.0.1:55542'));
