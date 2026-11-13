# Bharat Last-Mile ID: Pass Generator

A local Level 1 pass generator with a form, QR preview, adjustable preview width, PNG downloads, and copy controls for tokens, public keys, and issuer metadata. HTML, JavaScript, and CSS live in `public/`; `server.mjs` signs passes and serves the application.

## Run

From the repository root, install dependencies with `npm ci`, then run:

```sh
npm run example:generator
```

Open <http://127.0.0.1:55542>. Bootstrap and fonts load from CDNs.

Enter the holder name, international phone number (such as `+919876543210`), common property address, and delivery units. A Google Place ID is optional and is not looked up or verified. Phone is required by this demo's form but optional in the specification. Assignment and pickup are assumed complete.

Passes last 30 minutes. Batches split to respect the 32-delivery and 2,048-byte token limits. The downloaded QR uses byte mode, error-correction level M, a four-module margin, and six pixels per module. Preview resizing does not change the downloaded PNG; test physical scanning on real devices.

## Public documents and reader exchange

The default issuer is `swiggy.example` and the key ID is `test-key-01`. The **Public JWK Set & metadata** control copies keys and metadata for use in another app. See the [combined walkthrough](../README.md) for the reader in this repository.

Bundled [metadata](public-documents/metadata.json) and [public keys](public-documents/jwks.json) describe the default issuer. The server exposes them at `/.well-known/bharat-last-mile-id` and `/.well-known/bharat-last-mile-id.jwks` over local HTTP. These are inspection endpoints, not public HTTPS discovery. Changing the form's issuer changes the signed claim and copied metadata, but does not change the default server metadata or publish documents for that domain.

The server uses the repository's intentionally public [test private key](../../tests/keys/test-private-key.pem). Use synthetic data and never use this key for real credentials. This is not a Swiggy product or integration.

## Tests and supporting files

From the repository root:

```sh
node --test examples/generator/app.test.mjs
```

Tests cover QR decoding, signatures, expiry, invalid inputs, Unicode, batching, issuer fields, and HTTP endpoints. `lib/` retains the generator's protocol and QR helpers, using the root schemas and dependencies.
