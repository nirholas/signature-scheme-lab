import { SCHEMES } from './src/schemes.js';
import { budgetFor, signerCount, V1_MAX, V1_OVERHEAD, LEGACY_MAX, LEGACY_OVERHEAD } from './src/budget.js';

const PRODUCT = {
  slug: 'signature-scheme-lab',
  name: 'Signature Scheme Lab',
  kind: 'crypto',
  description:
    'Compare byte budgets for Ed25519, secp256k1, BLS, one-time signatures, ML-DSA and SLH-DSA.',
};
const source = document.querySelector('#source');
const output = document.querySelector('#output');
const bytesEl = document.querySelector('#bytes');
const partsEl = document.querySelector('#parts');
const savedEl = document.querySelector('#saved');
const meter = document.querySelector('#meter');
const notice = document.querySelector('#notice');
const schemeRows = document.querySelector('#scheme-rows');
const schemeSigners = document.querySelector('#scheme-signers');
const measureButton = document.querySelector('#measure');
const measureNotice = document.querySelector('#measure-notice');
const example =
  'proofBytes=2048\npublicInputsBytes=320\nsignatures=4\naccounts=12\ninstructionBytes=180';
source.value = example;

const encoder = new TextEncoder();
const hex = (value) =>
  Array.from(encoder.encode(value), (byte) => byte.toString(16).padStart(2, '0')).join('');

async function digest(value) {
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}

function fields(value) {
  return Object.fromEntries(
    value
      .split(/\n+/)
      .map((line) => line.split(/[:=]/, 2).map((x) => x.trim()))
      .filter((pair) => pair.length === 2),
  );
}

async function artifact(value) {
  const hash = await digest(value);
  const base = {
    protocol: 'txv1-labs/1',
    product: PRODUCT.slug,
    type: PRODUCT.kind,
    createdAt: new Date().toISOString(),
    contentHash: 'sha256:' + hash,
  };
  const parsed = fields(value);
  return {
    ...base,
    schemeStudy: parsed,
    signatureBudgets: SCHEMES.map((scheme) => budgetFor(scheme, signerCount(parsed))),
    warning: 'Sizing model; no proof verification is performed.',
  };
}

const yesNo = (flag) => (flag ? 'Yes' : 'No');

function renderSchemes(signers) {
  schemeSigners.textContent = String(signers);
  schemeRows.replaceChildren(
    ...SCHEMES.map((scheme) => {
      const budget = budgetFor(scheme, signers);
      const row = document.createElement('tr');
      row.dataset.scheme = scheme.id;
      const cells = [
        [scheme.name, 'th'],
        [scheme.family],
        [scheme.publicKeyBytes.toLocaleString()],
        [scheme.signatureBytes.toLocaleString()],
        [budget.signatureBytes.toLocaleString()],
        [budget.fitsV1 ? 'Fits' : 'Over'],
        [budget.fitsLegacy ? 'Fits' : 'Over'],
        [String(budget.maxSignersV1)],
        [scheme.quantumSafe ? 'Yes' : 'No'],
        ['Not measured'],
      ];
      cells.forEach(([text, tag = 'td'], index) => {
        const cell = document.createElement(tag);
        if (tag === 'th') cell.scope = 'row';
        cell.textContent = text;
        if (index === 5) cell.className = budget.fitsV1 ? 'fit' : 'over';
        if (index === 6) cell.className = budget.fitsLegacy ? 'fit' : 'over';
        if (index === 8) cell.className = scheme.quantumSafe ? 'fit' : 'over';
        if (index === 9) cell.className = 'measured';
        cell.title = index === 8 ? scheme.quantumNote : index === 1 ? scheme.standard : '';
        row.append(cell);
      });
      return row;
    }),
  );
}

async function generate() {
  const result = await artifact(source.value.trim());
  const text = JSON.stringify(result, null, 2);
  output.textContent = text;
  const size = encoder.encode(text).byteLength;
  const v1 = Math.max(1, Math.ceil((size + V1_OVERHEAD) / V1_MAX));
  const legacy = Math.max(1, Math.ceil((size + LEGACY_OVERHEAD) / LEGACY_MAX));
  bytesEl.textContent = size.toLocaleString();
  partsEl.textContent = String(v1);
  savedEl.textContent = String(Math.max(0, legacy - v1));
  meter.style.width = Math.min(100, ((size + V1_OVERHEAD) / V1_MAX) * 100) + '%';
  meter.classList.toggle('over', size + V1_OVERHEAD > V1_MAX);
  notice.textContent =
    size + V1_OVERHEAD <= V1_MAX
      ? 'Estimated to fit one v1 transaction with conservative overhead.'
      : 'Requires multipart envelopes; content remains UTF-8 safe.';
  renderSchemes(signerCount(fields(source.value)));
  return text;
}

let measuring = null;

function measureOne(worker, id, message) {
  return new Promise((resolve, reject) => {
    worker.onmessage = (event) =>
      event.data.ok ? resolve(event.data.result) : reject(new Error(event.data.error));
    worker.onerror = (event) => reject(new Error(event.message || 'Measurement worker failed'));
    worker.postMessage({ id, message });
  });
}

async function measureAll() {
  if (measuring) return;
  measuring = new Worker(new URL('./src/measure-worker.js', import.meta.url), { type: 'module' });
  const worker = measuring;
  measureButton.disabled = true;
  const message = encoder.encode(source.value.trim() || example);
  let failures = 0;
  try {
    for (const scheme of SCHEMES) {
      const cell = schemeRows.querySelector(`tr[data-scheme="${scheme.id}"] .measured`);
      cell.textContent = 'Running';
      cell.className = 'measured';
      measureNotice.textContent = `Measuring ${scheme.name} in a background worker.`;
      try {
        const m = await measureOne(worker, scheme.id, message.slice().buffer);
        const sizesMatch =
          m.publicKeyBytes === scheme.publicKeyBytes && m.signatureBytes === scheme.signatureBytes;
        cell.textContent = m.valid && sizesMatch
          ? `Verified. Keygen ${Math.round(m.keygenMs)} ms, sign ${Math.round(m.signMs)} ms, verify ${Math.round(m.verifyMs)} ms`
          : 'Failed the check';
        cell.className = 'measured ' + (m.valid && sizesMatch ? 'fit' : 'over');
        if (!(m.valid && sizesMatch)) failures += 1;
      } catch (error) {
        failures += 1;
        cell.textContent = error.message;
        cell.className = 'measured over';
      }
    }
    measureNotice.textContent = failures
      ? `${failures} scheme(s) failed. Each row shows the reason.`
      : 'Every scheme generated a key, signed, verified, and rejected a tampered message and signature.';
  } finally {
    worker.terminate();
    measuring = null;
    measureButton.disabled = false;
  }
}

document.querySelector('#generate').onclick = generate;
document.querySelector('#example').onclick = () => {
  source.value = example;
  generate();
};
document.querySelector('#copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(output.textContent);
    notice.textContent = 'Copied the payload to the clipboard.';
  } catch {
    notice.textContent = 'The browser blocked clipboard access. Select the payload text and copy it manually.';
  }
};
document.querySelector('#download').onclick = () => {
  const blob = new Blob([output.textContent], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = PRODUCT.slug + '-payload.json';
  a.click();
  URL.revokeObjectURL(a.href);
};
measureButton.onclick = measureAll;

const registered = new Set();
const api = {
  register(...wallets) {
    wallets.forEach((wallet) => registered.add(wallet));
    return () => wallets.forEach((wallet) => registered.delete(wallet));
  },
};
try {
  window.addEventListener('wallet-standard:register-wallet', (event) => event.detail(api));
  window.dispatchEvent(new CustomEvent('wallet-standard:app-ready', { detail: api }));
} catch {
  notice.textContent = 'Wallet Standard discovery is unavailable in this browser.';
}

document.querySelector('#wallet').onclick = async (event) => {
  const button = event.currentTarget;
  try {
    const wallet = [...registered].find((item) => item.features?.['standard:connect']);
    if (!wallet) throw new Error('No Wallet Standard wallet detected');
    const result = await wallet.features['standard:connect'].connect();
    const account = result.accounts?.[0] || wallet.accounts?.[0];
    if (!account) throw new Error('Wallet returned no account');
    const send = wallet.features?.['solana:signAndSendTransaction'];
    const versions = send?.supportedTransactionVersions;
    const v1 = versions?.includes?.(1) || versions?.has?.(1);
    button.textContent =
      account.address.slice(0, 4) + '…' + account.address.slice(-4) + (v1 ? ' · v1' : ' · no v1');
  } catch (error) {
    notice.textContent = error.message;
  }
};

generate();
