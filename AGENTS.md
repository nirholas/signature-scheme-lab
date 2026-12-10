# AGENTS.md

Operating notes for AI coding agents (Claude Code, Codex, Cursor, Copilot and others) working in this repository. Everything here is derived from the files in the tree, so trust it over guesses, and update it when the facts change.

## What this repository is

Signature Scheme Lab is a browser page that compares how many bytes 11 signature schemes (Ed25519, secp256k1, BLS12-381 in two layouts, Lamport and Winternitz one-time signatures, ML-DSA-44/65/87, SLH-DSA-SHA2-128s/128f) spend on public keys and signatures, against the Solana transaction v1 limit (4,096 bytes) and the legacy limit (1,232 bytes). The Measure button runs real key generation, signing and verification in a Web Worker. It signs and sends no transaction.

- Source: https://github.com/nirholas/signature-scheme-lab
- Language: JavaScript (ES modules), bundled with esbuild
- License: MIT (see the LICENSE file)

## Repository layout

- `index.html`, `styles.css`: the page.
- `app.js`: page logic. Reads the textbox, builds the `txv1-labs/1` JSON envelope, fills the scheme table, runs the wallet connect button and the worker.
- `src/schemes.js`: the 11 scheme definitions (key sizes, signature sizes, keygen, sign, verify) on top of `@noble/curves`, `@noble/hashes` and `@noble/post-quantum`.
- `src/budget.js`: byte budget maths (320-byte v1 and 220-byte legacy overhead constants, `signatureBytes`, `maxSigners`, `budgetFor`, `signerCount`) and the `parseFields` key:value parser.
- `src/measure-worker.js`: Web Worker that times keygen, sign and verify on the textbox text.
- `tests.mjs`: scheme size and budget checks. It imports the noble libraries, so it needs `npm ci` first.
- `tests-parser.mjs`: `parseFields` regression tests. No dependencies.
- `build.mjs`: esbuild bundle of `app.js` and the worker into `dist/`, plus copies of `index.html`, `styles.css` and `_headers`.
- `wrangler.jsonc`, `_headers`: Cloudflare Workers static assets config and the Content-Security-Policy.
- `concept.json`, `docs/PRODUCT.md`: product contract and notes.

## Setup and commands

```bash
npm ci --ignore-scripts
```

| Task | Command |
|---|---|
| test | `npm test` |
| build | `npm run build` |
| serve the build | `npm run dev` (builds, then serves `dist/` on port 4173) |
| deploy to Cloudflare | `npm run deploy` (owner only) |

Node `^22.20.0 || >=24.5.0`. CI runs `npm ci --ignore-scripts`, `npm test` and `npm run build` on Node 22 and 24.

## Rules

- The source files cannot be served as they are: `src/schemes.js` imports bare `@noble/...` specifiers that only resolve after `npm run build`. There is no GitHub Pages site for that reason. Do not enable Pages from the repository root.
- Every number the README or the page states must come from `src/schemes.js` and `src/budget.js`. Change a scheme, change the docs in the same commit.
- Keep the Content-Security-Policy in `_headers` valid: scripts are same-origin only, which is why the build bundles them.
- Never edit `.github/workflows/`. Never commit `dist/` or `node_modules/`.
- `.env` files are gitignored. Never commit credentials.
- Do not leave TODO comments, stub functions, placeholder data or commented-out code behind.
- Small, focused commits with a subject that describes the change.

## Where to raise things

- Bugs and feature requests: https://github.com/nirholas/signature-scheme-lab/issues
- Security issues: follow `SECURITY.md`, never a public issue.
