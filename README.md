# Signature Scheme Lab

<!-- three.ws:badges -->
[![GitHub stars](https://img.shields.io/github/stars/nirholas/signature-scheme-lab?style=flat&logo=github)](https://github.com/nirholas/signature-scheme-lab/stargazers) [![Last commit](https://img.shields.io/github/last-commit/nirholas/signature-scheme-lab?style=flat)](https://github.com/nirholas/signature-scheme-lab/commits) [![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen?style=flat)](https://github.com/nirholas/signature-scheme-lab/pulls) [![AI agent friendly](https://img.shields.io/badge/AI%20agents-AGENTS.md%20%2B%20llms.txt-6d5dfc?style=flat)](https://github.com/nirholas/signature-scheme-lab/blob/HEAD/AGENTS.md)
<!-- /three.ws:badges -->


Compare byte budgets for Ed25519, secp256k1, BLS, one-time signatures, ML-DSA and SLH-DSA.

## Why this exists

Solana transaction v1 raises the maximum transaction size from 1,232 to 4,096 bytes. Signature Scheme Lab explores a focused consumer use of that space while making the wire budget visible.

## Working features

- Responsive monochrome product UI with deterministic payload generation
- Byte-budget table for Ed25519, secp256k1, BLS12-381, Lamport and Winternitz one-time signatures, ML-DSA-44/65/87 (FIPS 204) and SLH-DSA-SHA2-128s/128f (FIPS 205): public key, signature, total for N signers, fit against the v1 and legacy ceilings, and a quantum-safety column
- A "Measure every scheme" button that runs real key generation, signing and verification in a Web Worker, checks the produced sizes against the standard, and confirms a tampered message and a tampered signature are rejected
- Live UTF-8 byte meter, v1 fit estimate, and legacy transaction comparison
- Wallet Standard discovery and v1 capability reporting
- Copy and download flows with no server, account, analytics, or custody
- Production build that bundles `@noble/curves`, `@noble/hashes` and `@noble/post-quantum` with esbuild into same-origin scripts, plus a Cloudflare Workers static configuration
- Product contract test, security headers, security policy, and architecture docs

## Status

This is a functional product prototype, not an audited transaction broadcaster. It intentionally stops at payload generation so users cannot mistake experimental sizing logic for a reviewed signing flow. Integrate the generated artifact with [First](https://github.com/nirholas/first-onchain) or a reviewed `@solana/kit >= 8` v1 sender.

## Run

```bash
npm ci
npm test
npm run build
npm run dev
```

Open http://localhost:4173. To deploy after authenticating Wrangler, run `npm run deploy`.

## Transaction v1 rules

- Use transaction version 1 to access the 4,096-byte ceiling.
- Set compute-unit and loaded-accounts-data-size limits explicitly; v1 defaults both to zero.
- Check `supportedTransactionVersions.has(1)` before asking a wallet to sign.
- Readers must set `maxSupportedTransactionVersion: 1`.
- Read sponsor and indexer limits from `transactionConfig`, not Compute Budget instructions.
- V1 supports 64 inline addresses, rejects duplicates, and does not use address lookup tables.

See [docs/PRODUCT.md](docs/PRODUCT.md) for product boundaries and extension points.

## License

MIT

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=nirholas/signature-scheme-lab&type=Date)](https://www.star-history.com/#nirholas/signature-scheme-lab&Date)

<!-- three.ws:growth -->
## Support the project

If signature-scheme-lab saves you time, **[star it on GitHub](https://github.com/nirholas/signature-scheme-lab)**. Stars are how other developers and AI agents find the repositories worth trusting, and they cost you one click.

Know someone who would use it? [Post on X](https://twitter.com/intent/tweet?text=signature-scheme-lab%3A%20Compare%20byte%20budgets%20for%20Ed25519%2C%20secp256k1%2C%20BLS%2C%20and%20one-time%20signatures&url=https%3A%2F%2Fgithub.com%2Fnirholas%2Fsignature-scheme-lab) · [Share on Bluesky](https://bsky.app/intent/compose?text=signature-scheme-lab%3A%20Compare%20byte%20budgets%20for%20Ed25519%2C%20secp256k1%2C%20BLS%2C%20and%20one-time%20signatures%20https%3A%2F%2Fgithub.com%2Fnirholas%2Fsignature-scheme-lab) · [Share on LinkedIn](https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fgithub.com%2Fnirholas%2Fsignature-scheme-lab) · [Submit to Hacker News](https://news.ycombinator.com/submitlink?u=https%3A%2F%2Fgithub.com%2Fnirholas%2Fsignature-scheme-lab&t=signature-scheme-lab%3A%20Compare%20byte%20budgets%20for%20Ed25519%2C%20secp256k1%2C%20BLS%2C%20and%20one-time%20signatures) · [Share on Reddit](https://www.reddit.com/submit?url=https%3A%2F%2Fgithub.com%2Fnirholas%2Fsignature-scheme-lab&title=signature-scheme-lab%3A%20Compare%20byte%20budgets%20for%20Ed25519%2C%20secp256k1%2C%20BLS%2C%20and%20one-time%20signatures)

## Built for AI agents too

Coding agents and LLM tooling can read this repo directly: [AGENTS.md](./AGENTS.md), [llms.txt](./llms.txt), [llms-full.txt](./llms-full.txt). Point an agent at `https://github.com/nirholas/signature-scheme-lab` and it has the context it needs.

## More from the same author

- [All repositories by nirholas](https://github.com/nirholas/nirholas#readme): the full catalog, grouped by topic
- [three.ws](https://three.ws): the platform for 3D AI agents with Solana wallets, a skill marketplace and x402 payments
- Questions or ideas: [open an issue](https://github.com/nirholas/signature-scheme-lab/issues) or [start a discussion](https://github.com/nirholas/signature-scheme-lab/discussions)

## Contributors

[![Contributors](https://contrib.rocks/image?repo=nirholas/signature-scheme-lab)](https://github.com/nirholas/signature-scheme-lab/graphs/contributors)

<!-- /three.ws:growth -->
