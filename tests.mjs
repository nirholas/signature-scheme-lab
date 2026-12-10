import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { SCHEMES, measureScheme } from './src/schemes.js';
import {
  LEGACY_MAX,
  LEGACY_OVERHEAD,
  V1_MAX,
  V1_OVERHEAD,
  budgetFor,
  maxSigners,
  signatureBytes,
  signerCount,
} from './src/budget.js';

const message = new TextEncoder().encode('signature-scheme-lab test message');

test('product contract', () => {
  const concept = JSON.parse(readFileSync('concept.json', 'utf8'));
  assert.equal(concept.transactionVersion, 1);
  assert.equal(concept.maxTransactionBytes, V1_MAX);
  assert.equal(concept.legacyTransactionBytes, LEGACY_MAX);
  assert.ok(concept.description.length > 40);
  const app = readFileSync('app.js', 'utf8');
  assert.match(app, /maxSupportedTransactionVersion|supportedTransactionVersions|transactionConfig|v1/);
});

test('the table covers classical, one-time, lattice and hash-based schemes', () => {
  const ids = SCHEMES.map((scheme) => scheme.id);
  for (const id of [
    'ed25519',
    'secp256k1',
    'bls12-381-min-pk',
    'bls12-381-min-sig',
    'lamport-sha256',
    'wots-sha256',
    'ml-dsa-44',
    'ml-dsa-65',
    'ml-dsa-87',
    'slh-dsa-sha2-128s',
    'slh-dsa-sha2-128f',
  ]) {
    assert.ok(ids.includes(id), id + ' is missing');
  }
  assert.equal(new Set(ids).size, ids.length);
});

test('ML-DSA and SLH-DSA sizes match FIPS 204 and FIPS 205', () => {
  const sizes = Object.fromEntries(SCHEMES.map((s) => [s.id, [s.publicKeyBytes, s.signatureBytes]]));
  assert.deepEqual(sizes['ml-dsa-44'], [1312, 2420]);
  assert.deepEqual(sizes['ml-dsa-65'], [1952, 3309]);
  assert.deepEqual(sizes['ml-dsa-87'], [2592, 4627]);
  assert.deepEqual(sizes['slh-dsa-sha2-128s'], [32, 7856]);
  assert.deepEqual(sizes['slh-dsa-sha2-128f'], [32, 17088]);
  for (const id of Object.keys(sizes).filter((k) => k.startsWith('ml-dsa') || k.startsWith('slh-dsa'))) {
    assert.equal(SCHEMES.find((s) => s.id === id).quantumSafe, true);
  }
  for (const id of ['ed25519', 'secp256k1', 'bls12-381-min-pk', 'bls12-381-min-sig']) {
    assert.equal(SCHEMES.find((s) => s.id === id).quantumSafe, false);
  }
});

for (const scheme of SCHEMES) {
  test(`${scheme.name}: real sizes, round trip, and tamper rejection`, () => {
    const measured = measureScheme(scheme, message);
    assert.equal(measured.publicKeyBytes, scheme.publicKeyBytes, 'public key size');
    assert.equal(measured.signatureBytes, scheme.signatureBytes, 'signature size');
    assert.equal(measured.valid, true, 'signature verifies and tampering is rejected');
  });
}

test('a signature from one key does not verify under another key', () => {
  for (const scheme of SCHEMES.filter((s) => !s.id.startsWith('slh-dsa-sha2-128s'))) {
    const a = scheme.generate();
    const b = scheme.generate();
    const signature = scheme.sign(message, a.secretKey);
    assert.equal(scheme.verify(signature, message, a.publicKey), true, scheme.id);
    assert.equal(scheme.verify(signature, message, b.publicKey), false, scheme.id + ' accepted a foreign key');
  }
});

test('verify answers false for truncated or empty input instead of throwing', () => {
  for (const scheme of SCHEMES) {
    const keys = scheme.generate();
    const signature = scheme.sign(message, keys.secretKey);
    assert.equal(scheme.verify(signature.slice(1), message, keys.publicKey), false, scheme.id + ' truncated signature');
    assert.equal(scheme.verify(new Uint8Array(0), message, keys.publicKey), false, scheme.id + ' empty signature');
    assert.equal(scheme.verify(signature, message, keys.publicKey.slice(1)), false, scheme.id + ' truncated key');
  }
});

test('one-time schemes: a second message under the same key is a different signature', () => {
  for (const id of ['lamport-sha256', 'wots-sha256']) {
    const scheme = SCHEMES.find((s) => s.id === id);
    const keys = scheme.generate();
    const other = new TextEncoder().encode('another message');
    const first = scheme.sign(message, keys.secretKey);
    const second = scheme.sign(other, keys.secretKey);
    assert.notDeepEqual(first, second);
    assert.equal(scheme.verify(second, message, keys.publicKey), false, id + ' accepted a signature for another message');
  }
});

test('budget model matches the allowances the payload preview uses', () => {
  const ed = SCHEMES.find((s) => s.id === 'ed25519');
  assert.equal(signatureBytes(ed, 4), 4 * (32 + 64));
  assert.equal(signatureBytes(ed, 0), 0);
  assert.equal(maxSigners(ed, V1_MAX, V1_OVERHEAD), Math.floor((V1_MAX - V1_OVERHEAD) / 96));
  assert.equal(maxSigners(ed, LEGACY_MAX, LEGACY_OVERHEAD), Math.floor((LEGACY_MAX - LEGACY_OVERHEAD) / 96));
  assert.throws(() => signatureBytes(ed, -1), RangeError);
  assert.throws(() => signatureBytes(ed, 1.5), RangeError);
});

test('ML-DSA-65 does not fit v1 even for one signer, and ML-DSA-44 fits exactly one', () => {
  const dsa = SCHEMES.find((s) => s.id === 'ml-dsa-65');
  assert.equal(budgetFor(dsa, 1).fitsV1, false, '1952 + 3309 + overhead exceeds 4096');
  assert.equal(budgetFor(dsa, 1).maxSignersV1, 0);
  const small = SCHEMES.find((s) => s.id === 'ml-dsa-44');
  assert.equal(budgetFor(small, 1).fitsV1, true);
  assert.equal(budgetFor(small, 1).fitsLegacy, false);
  assert.equal(budgetFor(small, 2).fitsV1, false);
});

test('BLS aggregation keeps one signature however many keys sign', () => {
  const bls = SCHEMES.find((s) => s.id === 'bls12-381-min-pk');
  assert.equal(signatureBytes(bls, 1), 48 + 96);
  assert.equal(signatureBytes(bls, 10), 10 * 48 + 96);
  assert.ok(maxSigners(bls, V1_MAX, V1_OVERHEAD) > maxSigners(SCHEMES.find((s) => s.id === 'ed25519'), V1_MAX, V1_OVERHEAD));
});

test('signer count is read from the source material and bounded', () => {
  assert.equal(signerCount({ signatures: '4' }), 4);
  assert.equal(signerCount({}), 1);
  assert.equal(signerCount({ signatures: 'many' }), 1);
  assert.equal(signerCount({ signatures: '0' }), 1);
  assert.equal(signerCount({ signatures: '9999' }), 1);
});
