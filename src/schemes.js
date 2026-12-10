import { ed25519 } from '@noble/curves/ed25519.js';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { bls12_381 } from '@noble/curves/bls12-381.js';
import { ml_dsa44, ml_dsa65, ml_dsa87 } from '@noble/post-quantum/ml-dsa.js';
import { slh_dsa_sha2_128f, slh_dsa_sha2_128s } from '@noble/post-quantum/slh-dsa.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { concatBytes, randomBytes } from '@noble/hashes/utils.js';

const HASH = 32;

function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function guarded(verify) {
  return (signature, message, publicKey) => {
    try {
      return verify(signature, message, publicKey) === true;
    } catch {
      return false;
    }
  };
}

function fromSigner(signer, info) {
  return {
    ...info,
    generate() {
      const { secretKey, publicKey } = signer.keygen();
      return { secretKey, publicKey };
    },
    sign: (message, secretKey) => signer.sign(message, secretKey),
    verify: guarded((signature, message, publicKey) => signer.verify(signature, message, publicKey)),
  };
}

function fromBls(mode, pointCodec, info) {
  return {
    ...info,
    generate() {
      const { secretKey, publicKey } = mode.keygen();
      return { secretKey, publicKey: publicKey.toBytes() };
    },
    sign: (message, secretKey) => mode.Signature.toBytes(mode.sign(mode.hash(message), secretKey)),
    verify: guarded((signature, message, publicKey) =>
      mode.verify(mode.Signature.fromBytes(signature), mode.hash(message), pointCodec.Point.fromBytes(publicKey)),
    ),
  };
}

/**
 * Lamport one-time signature over SHA-256. Every bit of the message digest
 * reveals one of two secret preimages, so the signature is 256 * 32 bytes and
 * the public key holds all 512 hashes.
 */
function lamport() {
  const BITS = HASH * 8;
  const bitAt = (digest, i) => (digest[i >> 3] >> (7 - (i & 7))) & 1;
  return {
    generate() {
      const secretKey = randomBytes(2 * BITS * HASH);
      const parts = [];
      for (let i = 0; i < 2 * BITS; i++) parts.push(sha256(secretKey.subarray(i * HASH, (i + 1) * HASH)));
      return { secretKey, publicKey: concatBytes(...parts) };
    },
    sign(message, secretKey) {
      const digest = sha256(message);
      const parts = [];
      for (let i = 0; i < BITS; i++) {
        const slot = 2 * i + bitAt(digest, i);
        parts.push(secretKey.subarray(slot * HASH, (slot + 1) * HASH));
      }
      return concatBytes(...parts);
    },
    verify: guarded((signature, message, publicKey) => {
      if (signature.length !== BITS * HASH || publicKey.length !== 2 * BITS * HASH) return false;
      const digest = sha256(message);
      let ok = true;
      for (let i = 0; i < BITS; i++) {
        const slot = 2 * i + bitAt(digest, i);
        const expected = publicKey.subarray(slot * HASH, (slot + 1) * HASH);
        ok = constantTimeEqual(sha256(signature.subarray(i * HASH, (i + 1) * HASH)), expected) && ok;
      }
      return ok;
    }),
  };
}

/**
 * Winternitz one-time signature (w = 16, SHA-256). The digest is split into 64
 * nibbles plus a 3-nibble checksum, giving 67 hash chains. Each chain step is
 * domain separated by chain index and step so chains cannot be spliced
 * together. The public key is the hash of all chain ends, which the verifier
 * recomputes from the signature, so it stays 32 bytes.
 */
function winternitz() {
  const W = 16;
  const MSG_CHAINS = 64;
  const CHAIN_COUNT = MSG_CHAINS + 3;
  const step = (chain, index, value) => sha256(Uint8Array.of(0x01, chain, index, ...value));

  function advance(chain, from, to, value) {
    let out = value;
    for (let j = from; j < to; j++) out = step(chain, j, out);
    return out;
  }

  function digits(message) {
    const digest = sha256(message);
    const out = [];
    for (const byte of digest) out.push(byte >> 4, byte & 15);
    let checksum = 0;
    for (const d of out) checksum += W - 1 - d;
    out.push((checksum >> 8) & 15, (checksum >> 4) & 15, checksum & 15);
    return out;
  }

  const secretFor = (seed, chain) => sha256(Uint8Array.of(0x00, chain, ...seed));

  return {
    generate() {
      const secretKey = randomBytes(HASH);
      const tops = [];
      for (let c = 0; c < CHAIN_COUNT; c++) tops.push(advance(c, 0, W - 1, secretFor(secretKey, c)));
      return { secretKey, publicKey: sha256(concatBytes(...tops)) };
    },
    sign(message, secretKey) {
      const parts = digits(message).map((d, c) => advance(c, 0, d, secretFor(secretKey, c)));
      return concatBytes(...parts);
    },
    verify: guarded((signature, message, publicKey) => {
      if (signature.length !== CHAIN_COUNT * HASH || publicKey.length !== HASH) return false;
      const tops = digits(message).map((d, c) =>
        advance(c, d, W - 1, signature.subarray(c * HASH, (c + 1) * HASH)),
      );
      return constantTimeEqual(sha256(concatBytes(...tops)), publicKey);
    }),
  };
}

const BROKEN_BY_SHOR = 'No. A large quantum computer running Shor\'s algorithm recovers the private key.';

/**
 * Every scheme the lab compares. `publicKeyBytes` and `signatureBytes` are the
 * encoded sizes the standard or library specifies; tests check them against
 * what each implementation really produces.
 */
export const SCHEMES = [
  fromSigner(ed25519, {
    id: 'ed25519',
    name: 'Ed25519',
    family: 'Classical',
    standard: 'RFC 8032, FIPS 186-5',
    quantumSafe: false,
    quantumNote: BROKEN_BY_SHOR,
    oneTime: false,
    aggregatable: false,
    publicKeyBytes: 32,
    signatureBytes: 64,
  }),
  fromSigner(secp256k1, {
    id: 'secp256k1',
    name: 'secp256k1 ECDSA',
    family: 'Classical',
    standard: 'SEC 2, ECDSA (compact, 33-byte compressed key)',
    quantumSafe: false,
    quantumNote: BROKEN_BY_SHOR,
    oneTime: false,
    aggregatable: false,
    publicKeyBytes: 33,
    signatureBytes: 64,
  }),
  fromBls(bls12_381.longSignatures, bls12_381.G1, {
    id: 'bls12-381-min-pk',
    name: 'BLS12-381 (G1 keys)',
    family: 'Classical',
    standard: 'IETF BLS signatures draft, minimal-pubkey-size',
    quantumSafe: false,
    quantumNote: BROKEN_BY_SHOR,
    oneTime: false,
    aggregatable: true,
    publicKeyBytes: 48,
    signatureBytes: 96,
  }),
  fromBls(bls12_381.shortSignatures, bls12_381.G2, {
    id: 'bls12-381-min-sig',
    name: 'BLS12-381 (G2 keys)',
    family: 'Classical',
    standard: 'IETF BLS signatures draft, minimal-signature-size',
    quantumSafe: false,
    quantumNote: BROKEN_BY_SHOR,
    oneTime: false,
    aggregatable: true,
    publicKeyBytes: 96,
    signatureBytes: 48,
  }),
  {
    id: 'lamport-sha256',
    name: 'Lamport (SHA-256)',
    family: 'One-time hash-based',
    standard: 'Lamport 1979',
    quantumSafe: true,
    quantumNote: 'Yes, while each key signs exactly one message. A second signature leaks the key.',
    oneTime: true,
    aggregatable: false,
    publicKeyBytes: 16384,
    signatureBytes: 8192,
    ...lamport(),
  },
  {
    id: 'wots-sha256',
    name: 'Winternitz W-OTS (w=16)',
    family: 'One-time hash-based',
    standard: 'Merkle 1989. Production use: LMS or XMSS (NIST SP 800-208)',
    quantumSafe: true,
    quantumNote: 'Yes, while each key signs exactly one message. Educational build: use LMS or XMSS for real deployments.',
    oneTime: true,
    aggregatable: false,
    publicKeyBytes: 32,
    signatureBytes: 2144,
    ...winternitz(),
  },
  fromSigner(ml_dsa44, {
    id: 'ml-dsa-44',
    name: 'ML-DSA-44',
    family: 'Lattice',
    standard: 'NIST FIPS 204 (category 2)',
    quantumSafe: true,
    quantumNote: 'Yes. Standardised by NIST in August 2024.',
    oneTime: false,
    aggregatable: false,
    publicKeyBytes: 1312,
    signatureBytes: 2420,
  }),
  fromSigner(ml_dsa65, {
    id: 'ml-dsa-65',
    name: 'ML-DSA-65',
    family: 'Lattice',
    standard: 'NIST FIPS 204 (category 3)',
    quantumSafe: true,
    quantumNote: 'Yes. The usual general-purpose choice.',
    oneTime: false,
    aggregatable: false,
    publicKeyBytes: 1952,
    signatureBytes: 3309,
  }),
  fromSigner(ml_dsa87, {
    id: 'ml-dsa-87',
    name: 'ML-DSA-87',
    family: 'Lattice',
    standard: 'NIST FIPS 204 (category 5), required by NSA CNSA 2.0',
    quantumSafe: true,
    quantumNote: 'Yes. The parameter set CNSA 2.0 requires.',
    oneTime: false,
    aggregatable: false,
    publicKeyBytes: 2592,
    signatureBytes: 4627,
  }),
  fromSigner(slh_dsa_sha2_128s, {
    id: 'slh-dsa-sha2-128s',
    name: 'SLH-DSA-SHA2-128s',
    family: 'Stateless hash-based',
    standard: 'NIST FIPS 205 (category 1, small signatures)',
    quantumSafe: true,
    quantumNote: 'Yes. Security rests only on SHA-256, at the cost of slow signing.',
    oneTime: false,
    aggregatable: false,
    publicKeyBytes: 32,
    signatureBytes: 7856,
  }),
  fromSigner(slh_dsa_sha2_128f, {
    id: 'slh-dsa-sha2-128f',
    name: 'SLH-DSA-SHA2-128f',
    family: 'Stateless hash-based',
    standard: 'NIST FIPS 205 (category 1, fast signing)',
    quantumSafe: true,
    quantumNote: 'Yes. Faster signing than the s variant, with a much larger signature.',
    oneTime: false,
    aggregatable: false,
    publicKeyBytes: 32,
    signatureBytes: 17088,
  }),
];

export function schemeById(id) {
  return SCHEMES.find((scheme) => scheme.id === id);
}

/**
 * Generate a key, sign `message`, verify it, and confirm that a flipped bit in
 * the message and in the signature are both rejected. Returns the byte sizes
 * that were really produced and how long each step took.
 */
export function measureScheme(scheme, message, now = () => performance.now()) {
  const t0 = now();
  const { secretKey, publicKey } = scheme.generate();
  const t1 = now();
  const signature = scheme.sign(message, secretKey);
  const t2 = now();
  const accepted = scheme.verify(signature, message, publicKey);
  const t3 = now();

  const tamperedMessage = message.slice();
  tamperedMessage[0] ^= 1;
  const tamperedSignature = signature.slice();
  tamperedSignature[tamperedSignature.length >> 1] ^= 1;
  const rejectsTamperedMessage = !scheme.verify(signature, tamperedMessage, publicKey);
  const rejectsTamperedSignature = !scheme.verify(tamperedSignature, message, publicKey);

  return {
    id: scheme.id,
    publicKeyBytes: publicKey.length,
    signatureBytes: signature.length,
    valid: accepted && rejectsTamperedMessage && rejectsTamperedSignature,
    keygenMs: t1 - t0,
    signMs: t2 - t1,
    verifyMs: t3 - t2,
  };
}
