import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { generate, jwks } from '../examples/generator/server.mjs';
import { inspect } from '../examples/reader/server.mjs';
import { readQr } from '../examples/reader/lib/qr.mjs';

test('reader decodes and verifies every generator PNG in a delivery batch', async () => {
  const units = Array.from({ length: 40 }, (_, i) => `R-${i + 1}`);
  const result = await generate({
    issuer: 'issuer.example', name: 'Ramesh Kumar', phone: '+919876543210',
    address: 'Aparna Serene Park, Hyderabad', units
  });
  assert.ok(result.passes.length > 1);
  const directory = await mkdtemp(path.join(tmpdir(), 'lmid-exchange-'));
  const decodedUnits = [];
  try {
    for (const [index, pass] of result.passes.entries()) {
      const file = path.join(directory, `${index}.png`);
      await writeFile(file, Buffer.from(pass.qr.split(',')[1], 'base64'));
      const token = await readQr(file);
      assert.equal(token, pass.token);
      const verified = inspect(token, JSON.stringify(jwks), 'issuer.example', pass.payload.iat);
      assert.equal(verified.status, 'signature_verified');
      decodedUnits.push(...verified.payload.lmid.visit.deliveries.map(d => d.unit));
      assert.equal(inspect(token, JSON.stringify(jwks), 'wrong.example').status, 'issuer_mismatch');
      assert.equal(inspect(token, JSON.stringify(jwks), 'issuer.example', pass.payload.exp).status, 'expired');
    }
    assert.deepEqual(decodedUnits, units);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
