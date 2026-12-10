# Signature Scheme Lab: product brief

## Job to be done

Compare the bytes that 11 signature schemes (Ed25519, secp256k1, BLS12-381, Lamport and Winternitz one-time signatures, ML-DSA, SLH-DSA) spend on public keys and signatures against the Solana transaction v1 and legacy limits, and measure each scheme with real key generation, signing and verification in the browser.

## User flow

1. Connect a Wallet Standard wallet to identify the creator and inspect v1 support.
2. Edit the supplied crypto example.
3. Read the signature byte-budget table, which sizes the `signatures` count from the source against 11 schemes, and optionally measure each scheme for real in a worker.
4. Generate a deterministic `txv1-labs/1` artifact with a SHA-256 content digest.
5. Inspect encoded bytes, predicted v1 parts, and transaction savings over legacy.
6. Copy or download the artifact for review and later publication.

## Architecture

The site is HTML, CSS, and browser JavaScript. Hashes run locally with Web Crypto, and signature schemes come from the audited `@noble` libraries (`@noble/curves`, `@noble/hashes`, `@noble/post-quantum`), bundled at build time. Lamport and Winternitz one-time signatures are implemented in `src/schemes.js` on SHA-256. `src/budget.js` holds the byte model. The production build copies an immutable static artifact to `dist/`; Wrangler serves that directory from Cloudflare Workers. No secret, RPC key, wallet key, or user content crosses a project-owned server.

## Production boundary

This release is safe to deploy as a non-custodial generator. It does not claim that an estimate will always fit after a wallet modifies a transaction, and it does not broadcast. A production signing release must use `@solana/kit >= 8`, simulate explicit resource limits, verify the selected wallet advertises v1, and add end-to-end tests against Solana CLI 4.2+ before enabling mainnet.

## Growth loop

Every downloaded artifact includes the product slug and a deterministic content hash. A future verified gallery can index successful transactions, reassemble multipart records, and issue a share card without central custody.
