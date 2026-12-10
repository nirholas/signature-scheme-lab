# Security

Signature Scheme Lab never requests or stores a seed phrase or private key. Wallet connection is client-side and optional. The current release generates and measures payloads but does not broadcast transactions. Treat generated payloads as untrusted until reviewed. Report vulnerabilities privately through [GitHub Security Advisories](https://github.com/nirholas/signature-scheme-lab/security/advisories/new), not a public issue.

<!-- pq-crypto:start -->
## Cryptography and post-quantum readiness

Reviewed 2026-12-10 against NIST FIPS 203 (ML-KEM), FIPS 204 (ML-DSA) and FIPS 205 (SLH-DSA), NIST IR 8547 and NSA CNSA 2.0.

| Area | What this repository uses | Quantum status |
|---|---|---|
| Transport (Node.js) | TLS comes from the OpenSSL bundled with Node. Run it on Node 24 LTS, or Node 22.20 or later. | Node 22.20+ and 24.5+ bundle OpenSSL 3.5, which offers the hybrid X25519MLKEM768 key exchange (X25519 plus ML-KEM-768, FIPS 203) by default. Node 18 and 20 are end of life and bundle OpenSSL 3.0, which cannot negotiate it. |
| Application signatures (demonstrated) | Ed25519 and secp256k1 ECDSA (`@noble/curves`), BLS12-381 (`@noble/curves`), ML-DSA-44/65/87 and SLH-DSA-SHA2-128s/128f (`@noble/post-quantum`), plus Lamport and Winternitz one-time signatures built on SHA-256 (`@noble/hashes`). | Ed25519, ECDSA and BLS are quantum-vulnerable and shown for comparison. ML-DSA (FIPS 204) and SLH-DSA (FIPS 205) are the NIST post-quantum standards. The one-time schemes are educational: a key signs exactly one message, and production systems should use LMS or XMSS (NIST SP 800-208). |
| Browser keys | The Measure button generates throwaway keys inside a Web Worker with `crypto.getRandomValues` (through `@noble/hashes`), signs a fixed message, and discards them. Keys are never stored, logged, sent anywhere, or reused. | Nothing to migrate. No signing key for any real account is requested or held. |
| Wallet connection | Wallet Standard discovery only reads the account address and whether the wallet advertises transaction v1. This repository never asks a wallet to sign. | Wallet signatures remain the wallet's own scheme (Ed25519 on Solana) and move only with a protocol change. |
| Payload hash | SHA-256 content hash of the payload through Web Crypto. | Quantum safe at this size: SHA-256 keeps its security margin against quantum search. |

Dates that apply: NIST IR 8547 (final, October 2026) deprecates quantum-vulnerable signatures and key establishment (RSA, ECDSA, EdDSA, ECDH) after 2030 and disallows them after 2035, and disallows 112-bit symmetric ciphers in 2030. CNSA 2.0 requires quantum-resistant algorithms in new US National Security System acquisitions from 2027-01-01. AES-256 and SHA-256 or stronger keep their security margin against quantum search.

Report a weakness in this section the same way as any other vulnerability. To re-run the scan: `node scripts/pq-scan.mjs <path-to-this-repo>` from [nirholas/three.ws](https://github.com/nirholas/three.ws).
<!-- pq-crypto:end -->
