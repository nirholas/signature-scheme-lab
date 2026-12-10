# Signature Scheme Lab

Signature Scheme Lab is a static browser page that compares how many bytes 11 signature schemes spend on public keys and signatures for a given number of signers, set against Solana's 4,096-byte transaction v1 limit and the 1,232-byte legacy limit, and that can run real key generation, signing and verification for every scheme in your browser.

The schemes are Ed25519, secp256k1 ECDSA, two BLS12-381 variants, Lamport and Winternitz one-time signatures, ML-DSA-44, ML-DSA-65 and ML-DSA-87 (NIST FIPS 204), and SLH-DSA-SHA2-128s and 128f (NIST FIPS 205). Everything runs locally: no server, no account, no analytics, no key custody. Run it with the commands below. The page needs a bundling step (`@noble` imports), so GitHub Pages cannot serve it from the repository source and no public copy is linked here.

## What it does

1. You edit a text box of `key=value` lines. The default is `proofBytes=2048`, `publicInputsBytes=320`, `signatures=4`, `accounts=12` and `instructionBytes=180`. Only `signatures` (an integer from 1 to 64, otherwise 1) is used by the table. The other lines are copied into the payload as typed.
2. The **Signature byte budgets** table shows, for each scheme, its public key and signature size in bytes, the total for the chosen number of signers, whether that fits the v1 and the legacy limit, the most signers that fit v1, and whether the scheme resists a quantum computer. The model is simple: each signer adds one public key plus one signature, except that BLS signatures aggregate, so N signers cost N public keys plus a single signature. A fixed allowance of 320 bytes (v1) or 220 bytes (legacy) is kept back for the rest of the transaction.
3. **Measure every scheme** runs, in a Web Worker, real key generation, signing and verification with each scheme on the text in the box. It checks that the produced key and signature sizes equal the table, and that a tampered message and a tampered signature are both rejected. Each row then shows keygen, sign and verify times in milliseconds. SLH-DSA-128s takes a couple of seconds.
4. **Generate payload** returns a JSON envelope with `protocol: "txv1-labs/1"`, `product`, `type` (`crypto`), a `createdAt` timestamp, `contentHash` (SHA-256 of your trimmed text, via Web Crypto), your parsed lines as `schemeStudy`, `signatureBudgets` (one entry per scheme with `signatureBytes`, `fitsV1`, `fitsLegacy`, `maxSignersV1` and `maxSignersLegacy`), and the fixed `warning` string "Sizing model; no proof verification is performed."
5. The size meter shows that JSON's UTF-8 size, how many v1 transactions it would need (size plus a fixed 320 bytes, in 4,096-byte units) and how many fewer that is than legacy (size plus 220 bytes, in 1,232-byte units). These are heuristics, not a serialized transaction. **Copy** puts the JSON on the clipboard and **Download** saves it as `signature-scheme-lab-payload.json`.
6. **Connect wallet** finds a Wallet Standard wallet, connects it, and labels the button with a shortened address and `v1` or `no v1`, from the `supportedTransactionVersions` of that wallet's `solana:signAndSendTransaction` feature. It never asks for a signature.

It does not build, sign or send a Solana transaction, call any network or RPC, verify a zero-knowledge proof (`proofBytes` is only echoed), or make Solana accept the schemes it lists. The output is a sizing study for you or another program to use.

## Run locally

Needs Node `^22.20.0` or `>=24.5.0` (see `engines` in `package.json`) and Python 3 for the dev server.

```bash
git clone https://github.com/nirholas/signature-scheme-lab
cd signature-scheme-lab
npm ci
npm test          # real sign and verify round trips for all 11 schemes, size checks, budget model, parser
npm run build     # esbuild bundles app.js and the worker into dist/ together with index.html, styles.css, _headers
npm run dev       # builds, then python3 -m http.server 4173 --directory dist; open http://localhost:4173
```

`@noble/curves`, `@noble/hashes` and `@noble/post-quantum` (versions pinned in `package.json`) are bundled at build time into same-origin scripts. `npm run deploy` builds and runs `wrangler deploy` (Cloudflare Workers static assets, config in `wrangler.jsonc`) and needs an authenticated Wrangler.

## What the table says for the default four signers

These numbers come from the budget model in `src/budget.js` with `signatures=4`:

| Scheme | Bytes for 4 signers | Fits v1 (4,096) | Fits legacy (1,232) | Most signers in v1 |
|---|---|---|---|---|
| Ed25519 | 384 | Yes | Yes | 39 |
| secp256k1 ECDSA | 388 | Yes | Yes | 38 |
| BLS12-381 (G1 keys) | 288 | Yes | Yes | 76 |
| BLS12-381 (G2 keys) | 432 | Yes | Yes | 38 |
| Winternitz W-OTS (w=16) | 8,704 | No | No | 1 |
| ML-DSA-44 | 14,928 | No | No | 1 |
| ML-DSA-65, ML-DSA-87 | 21,044, 28,876 | No | No | 0 |
| SLH-DSA-SHA2-128s, 128f | 31,552, 68,480 | No | No | 0 |
| Lamport (SHA-256) | 98,304 | No | No | 0 |

## FAQ

### What is Signature Scheme Lab?

A single-page tool (`index.html`, `app.js`, `styles.css`, and `src/` for the scheme table, byte model and measuring worker) that sizes signature schemes against Solana's transaction v1 limit and can run real sign and verify round trips with each of them in the browser.

### Which signature schemes does it cover?

Eleven: Ed25519, secp256k1 ECDSA, BLS12-381 with G1 keys, BLS12-381 with G2 keys, Lamport (SHA-256), Winternitz W-OTS (w=16), ML-DSA-44, ML-DSA-65, ML-DSA-87, SLH-DSA-SHA2-128s and SLH-DSA-SHA2-128f. The list lives in `src/schemes.js`.

### Does Solana accept ML-DSA or SLH-DSA signatures?

Nothing in this repository makes it so. Solana transactions are signed with Ed25519 (wallets keep their own scheme, as the Wallet connection row of [SECURITY.md](SECURITY.md) notes). The table is a what-if about bytes: it answers how much room the keys and signatures would take, not whether the runtime would verify them.

### How many ML-DSA signatures fit in one v1 transaction?

At most one, and only for ML-DSA-44: 1,312 + 2,420 bytes plus the 320-byte allowance is 4,052 of 4,096. ML-DSA-65 (1,952 + 3,309) and ML-DSA-87 (2,592 + 4,627) do not fit even one signer. No ML-DSA parameter set fits a legacy transaction.

### How does the model count BLS signatures?

BLS signatures aggregate, so the model charges one public key per signer and a single signature in total (`N x public key + signature`). That is why BLS with G1 keys (48-byte keys, 96-byte signature) takes 288 bytes for four signers against 384 for Ed25519. Aggregation is only counted in the byte model: no aggregation is performed.

### What does "Measure every scheme" actually check?

For each scheme, in a Web Worker: it generates a key pair, signs your text, verifies the signature, and checks that a flipped bit in the message and a flipped bit in the signature are both rejected. It also checks that the key and signature lengths equal the table's. The timings it prints are from your browser on your machine.

### Are the one-time schemes safe to use?

No, treat them as teaching code. Lamport and Winternitz are implemented in `src/schemes.js` on SHA-256, a key may sign exactly one message, and a second signature leaks it. For production use LMS or XMSS (NIST SP 800-208).

### Is the output deterministic?

The `contentHash` is: it is the SHA-256 of your trimmed text. The JSON as a whole is not, because it includes a `createdAt` timestamp.

### Does it keep or send any key?

No. Measuring generates throwaway keys inside a Web Worker and discards them, the page makes no network request, and Connect wallet only reads the account address and whether the wallet advertises transaction v1.

### What is Solana transaction v1?

A transaction format specified in [SIMD-0385](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0385-transaction-v1.md): version byte 129 (`0x81`), up to 4,096 bytes (legacy: 1,232), up to 64 accounts, and no address lookup tables. This page's "0x81 discriminator" figure is that version byte.

### Can I use it in production?

Not as a sender. It is an unaudited prototype that stops at sizing and payload generation. See [docs/PRODUCT.md](docs/PRODUCT.md).

## License

MIT. See [LICENSE](LICENSE).

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=nirholas/signature-scheme-lab&type=Date)](https://www.star-history.com/#nirholas/signature-scheme-lab&Date)

<!-- three.ws:growth -->
## Support the project

If signature-scheme-lab saves you time, **[star it on GitHub](https://github.com/nirholas/signature-scheme-lab)**. Stars are how other developers and AI agents find the repositories worth trusting, and they cost you one click.

Know someone who would use it? [Post on X](https://twitter.com/intent/tweet?text=signature-scheme-lab%3A%20Compare%20how%20many%20bytes%2011%20signature%20schemes%2C%20from%20Ed25519%20to%20ML-DSA%2C%20spend%20against%20Solana%20v1&url=https%3A%2F%2Fgithub.com%2Fnirholas%2Fsignature-scheme-lab) · [Share on Bluesky](https://bsky.app/intent/compose?text=signature-scheme-lab%3A%20Compare%20how%20many%20bytes%2011%20signature%20schemes%2C%20from%20Ed25519%20to%20ML-DSA%2C%20spend%20against%20Solana%20v1%20https%3A%2F%2Fgithub.com%2Fnirholas%2Fsignature-scheme-lab) · [Share on LinkedIn](https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fgithub.com%2Fnirholas%2Fsignature-scheme-lab) · [Submit to Hacker News](https://news.ycombinator.com/submitlink?u=https%3A%2F%2Fgithub.com%2Fnirholas%2Fsignature-scheme-lab&t=signature-scheme-lab%3A%20Compare%20how%20many%20bytes%2011%20signature%20schemes%2C%20from%20Ed25519%20to%20ML-DSA%2C%20spend%20against%20Solana%20v1) · [Share on Reddit](https://www.reddit.com/submit?url=https%3A%2F%2Fgithub.com%2Fnirholas%2Fsignature-scheme-lab&title=signature-scheme-lab%3A%20Compare%20how%20many%20bytes%2011%20signature%20schemes%2C%20from%20Ed25519%20to%20ML-DSA%2C%20spend%20against%20Solana%20v1)

## Built for AI agents too

Coding agents and LLM tooling can read this repo directly: [AGENTS.md](./AGENTS.md), [llms.txt](./llms.txt), [llms-full.txt](./llms-full.txt). Point an agent at `https://github.com/nirholas/signature-scheme-lab` and it has the context it needs.

## More from the same author

- [All repositories by nirholas](https://github.com/nirholas/nirholas#readme): the full catalog, grouped by topic
- [three.ws](https://three.ws): the platform for 3D AI agents with Solana wallets, a skill marketplace and x402 payments
- Questions or ideas: [open an issue](https://github.com/nirholas/signature-scheme-lab/issues) or [start a discussion](https://github.com/nirholas/signature-scheme-lab/discussions)

## Contributors

[![Contributors](https://contrib.rocks/image?repo=nirholas/signature-scheme-lab)](https://github.com/nirholas/signature-scheme-lab/graphs/contributors)

<!-- /three.ws:growth -->
