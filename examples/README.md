# Pass Generator and Pass Reader

Two separate local applications demonstrate creating and reading Bharat Last-Mile ID Level 1 passes. Their interfaces, servers, and tests come from the Generator and Reader implementations. Each folder owns its application assets; dependencies, schemas, and public test keys are maintained at the repository root.

| Application | Folder | Start from repository root | URL |
| --- | --- | --- | --- |
| Pass Generator | [generator](generator/README.md) | `npm run example:generator` | <http://127.0.0.1:55542> |
| Pass Reader | [reader](reader/README.md) | `npm run example:reader` | <http://127.0.0.1:55552> |

## Run both

Requires Node.js 20 or newer. Run `npm ci` at the repository root, then start each application in its own terminal using the commands above. Both bind to the local loopback interface. Bootstrap and the generator's fonts load from CDNs.

The aliases `npm run example:issue` and `npm run example:verify` now start the generator and reader web servers, respectively.

## Exchange a pass

1. Open the generator, keep the default issuer `swiggy.example`, and enter synthetic holder and destination details.
2. Generate a pass and download its QR PNG. Large delivery batches produce multiple passes; download each separately.
3. Use **Public JWK Set & metadata** beside the issuer field to copy the public JWK Set. The bundled [public keys](generator/public-documents/jwks.json) are also available as a file.
4. Open the reader, set the same expected issuer, and paste the JWK Set into its public-key field. Its prefilled test key matches the generator's default key (`test-key-01`).
5. Upload the PNG and verify it. Inspect the verification result, delivery details, and collapsed raw token and JSON sections.

Generator passes expire after 30 minutes. Generate fresh passes when testing. Changing the issuer field requires changing the reader's expected issuer too; it does not publish metadata or keys for that domain.

## Scope

These are simulations using an intentionally public [test signing key](../tests/keys/test-private-key.pem), not real company integrations. Use synthetic data. QR contents are readable, and these keys must never sign real credentials.

The reader performs manual issuer/key binding and does not discover keys over HTTPS. It does not implement local issuer policy, a property directory, resident approval, or entry authorization. A successful signature check establishes neither presenter identity nor permission to enter. PNG upload is supported; camera scanning is not.

The applications retain separate protocol-helper copies from their original implementations. Sharing schemas and test keys does not demonstrate independent production conformance. Automated cross-application tests verify that generator PNGs can be decoded and signature-checked by the reader; physical camera scanning and production discovery remain outside those tests.

## Tests

```sh
npm run test:example
npm test
```

The example suite covers both apps, generator-to-reader QR exchange, and retained protocol regression tests for discovery and destination matching. The regression tests require OpenSSL 3 and loopback sockets. The full suite additionally checks schemas, signed fixtures, repository links, Markdown, and spelling.

Unsigned [passes](passes/), [metadata](metadata/), and [events](events/) remain separate illustrative protocol examples.
