/** Transaction ceilings in bytes: Solana legacy transactions and transaction v1. */
export const LEGACY_MAX = 1232;
export const V1_MAX = 4096;

/**
 * Conservative bytes the rest of a transaction needs (header, blockhash,
 * accounts, instructions). These are the same allowances the payload preview
 * already uses, so both views of a payload agree.
 */
export const LEGACY_OVERHEAD = 220;
export const V1_OVERHEAD = 320;

/**
 * Bytes a transaction spends on `signers` signatures from one scheme. Each
 * signer contributes a public key (it travels as an account key) and a
 * signature. A scheme with aggregation folds all signatures into one.
 */
export function signatureBytes(scheme, signers) {
  if (!Number.isInteger(signers) || signers < 0) throw new RangeError('signers must be a non-negative integer');
  if (signers === 0) return 0;
  if (scheme.aggregatable) return signers * scheme.publicKeyBytes + scheme.signatureBytes;
  return signers * (scheme.publicKeyBytes + scheme.signatureBytes);
}

/** The most signers whose signatures fit under `ceiling` after `overhead`. */
export function maxSigners(scheme, ceiling, overhead) {
  const room = ceiling - overhead;
  if (scheme.aggregatable) {
    return room < scheme.signatureBytes ? 0 : Math.floor((room - scheme.signatureBytes) / scheme.publicKeyBytes);
  }
  return Math.max(0, Math.floor(room / (scheme.publicKeyBytes + scheme.signatureBytes)));
}

/** One scheme's budget for a given signer count, against both ceilings. */
export function budgetFor(scheme, signers) {
  const bytes = signatureBytes(scheme, signers);
  return {
    id: scheme.id,
    name: scheme.name,
    signers,
    signatureBytes: bytes,
    fitsV1: bytes + V1_OVERHEAD <= V1_MAX,
    fitsLegacy: bytes + LEGACY_OVERHEAD <= LEGACY_MAX,
    maxSignersV1: maxSigners(scheme, V1_MAX, V1_OVERHEAD),
    maxSignersLegacy: maxSigners(scheme, LEGACY_MAX, LEGACY_OVERHEAD),
  };
}

/** Pull a usable signer count out of the free-form source fields. */
export function signerCount(fields) {
  const parsed = Number.parseInt(fields.signatures ?? '', 10);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 64 ? parsed : 1;
}

/**
 * Parse `key=value` or `key: value` lines into an object. Each line is split at
 * its first separator, so a value may itself contain `:` or `=` (a URL with a
 * port, a query string). Lines with no separator are skipped.
 */
export function parseFields(value) {
  return Object.fromEntries(
    value
      .split(/\n+/)
      .map((line) => {
        const at = line.search(/[:=]/);
        return at < 0 ? [] : [line.slice(0, at).trim(), line.slice(at + 1).trim()];
      })
      .filter((pair) => pair.length === 2),
  );
}
