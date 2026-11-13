# Bharat Last-Mile ID: Pass Reader

A local reader with PNG upload, a manually supplied public key and expected issuer, decoded delivery details, and collapsed raw token and JSON views. HTML, JavaScript, and CSS live alongside `server.mjs`.

## Run

From the repository root, install dependencies with `npm ci`, then run:

```sh
npm run example:reader
```

Open <http://127.0.0.1:55552>. Bootstrap loads from a CDN.

Upload a PNG from the [generator](../generator/README.md). Supply its public JWK Set (or P-256 public PEM key) and matching issuer domain. The default key is prefilled from the repository's [test JWK Set](../../tests/keys/jwks.json), with key ID `test-key-01`. Follow the [combined walkthrough](../README.md) to exchange a pass.

The **Create a test pass** section can also generate and download a QR using the public test signing key. Passes expire after the selected interval.

## Verification scope

Successful signature verification appears in green. Issuer acceptance, destination confirmation, resident approval, and entry decisions remain separate manual states. The supplied key does not establish issuer trust or presenter identity.

This is a simulation, not a conforming production reader. It has no automatic HTTPS discovery, property directory, issuer-acceptance policy, camera scanner, or approval integration. Only PNG uploads are supported. Use synthetic data; the signing key is public test material.

## Tests and supporting files

From the repository root:

```sh
node --test examples/reader/demo.test.mjs
```

Tests cover PNG round trips, signatures, issuer mismatch, tampering, expiry, and invalid generation fields. `lib/` retains the original protocol, QR, issuer, discovery, and reconciliation helpers needed by this app and the repository's protocol regression tests. The discovery and reconciliation helpers are not part of the reader web flow. They use the root schemas, dependencies, and test keys.
