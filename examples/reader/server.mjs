import http from 'node:http';
import { readFile, writeFile, unlink } from 'node:fs/promises';
import { randomUUID, createPublicKey } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import QRCode from 'qrcode';
import { createPasses } from './lib/swiggy-issuer.mjs';
import { readQr } from './lib/qr.mjs';
import { parseToken, validateClaims, verifySignature, signingKey } from './lib/protocol.mjs';

const privateKey = await readFile(new URL('../../tests/keys/test-private-key.pem', import.meta.url));
const testJwks = await readFile(new URL('../../tests/keys/jwks.json', import.meta.url), 'utf8');
const root = path.dirname(new URL(import.meta.url).pathname);
export async function generate(input) {
 const instructions = {issuer: input.issuer, holder: {name: input.name, ...(input.phone ? {phone:input.phone}: {})}, ...(input.vehicle ? {vehicle:{registration:input.vehicle,country:'IN'}} : {}), place:{address:input.address, ...(input.placeName ? {name:input.placeName}: {})}, deliveries:input.deliveries, assignmentConfirmed:true, pickupConfirmed:true, validitySeconds:Number(input.validity)*60};
 const passes = createPasses(instructions, privateKey);
 return Promise.all(passes.map(async p=>({token:p.token, image:await QRCode.toDataURL([{data:Buffer.from(p.token,'ascii'),mode:'byte'}],{errorCorrectionLevel:'M',margin:4,scale:6}), payload:p.payload})));
}
export function inspect(token, publicKey, expectedIssuer, now = Math.floor(Date.now()/1000)) {
 let parsed;
 try { parsed = parseToken(token); } catch(e) { return {status:e.code || 'invalid_claims'}; }
 const result = {header:parsed.header, payload:parsed.payload, token, issuerBinding:'not_confirmed'};
 try {
   if (!expectedIssuer || parsed.payload.iss !== expectedIssuer) { result.status='issuer_mismatch'; return result; }
   result.issuerBinding='manual';
   let key;
   if (publicKey.trim().startsWith('{')) key = signingKey(JSON.parse(publicKey), parsed.header.kid);
   else { key = createPublicKey(publicKey); if (key.asymmetricKeyType !== 'ec' || key.asymmetricKeyDetails.namedCurve !== 'prime256v1') throw Error('key_unavailable'); }
   verifySignature(parsed,key); validateClaims(parsed.payload,now); result.status='signature_verified';
 } catch(e) { result.status=e.code || (e.message === 'key_unavailable' ? e.message : 'key_unavailable'); }
 return result;
}
async function body(req) { let chunks=[], size=0; for await(const c of req){size+=c.length;if(size>12*1024*1024) throw Error('file_too_large');chunks.push(c)} return JSON.parse(Buffer.concat(chunks)); }
export const server=http.createServer(async(req,res)=>{
 try {
  const url=new URL(req.url,'http://localhost');
  if(req.method==='GET') { const files={'/':'index.html','/app.js':'app.js','/style.css':'style.css'}; if(url.pathname==='/test-key'){res.setHeader('Content-Type','application/json');return res.end(testJwks)} const file=files[url.pathname]; if(!file){res.writeHead(404);return res.end()} res.setHeader('Content-Type',file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css':'text/javascript');return res.end(await readFile(path.join(root,file))); }
  if(req.method!=='POST') {res.writeHead(405);return res.end()}
  const data=await body(req); let output;
  if(url.pathname==='/generate') output=await generate(data);
  else if(url.pathname==='/verify') { let token=data.token; if(data.image){const file=path.join(tmpdir(),`lmid-${randomUUID()}.png`); try {await writeFile(file,Buffer.from(data.image,'base64'),{mode:0o600});token=await readQr(file)} finally {await unlink(file).catch(()=>{})}} output=inspect(token || '',data.key || '',data.issuer || ''); }
  else {res.writeHead(404);return res.end()}
  res.setHeader('Content-Type','application/json');res.end(JSON.stringify(output));
 } catch(e) {res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:e.code || e.message || 'invalid_input'}));}
});
if(process.argv[1] === new URL(import.meta.url).pathname) server.listen(55552,'127.0.0.1',()=>console.log('Demo: http://localhost:55552'));
