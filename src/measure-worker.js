import { schemeById, measureScheme } from './schemes.js';

/**
 * Runs real key generation, signing and verification off the main thread.
 * SLH-DSA signing takes seconds in JavaScript, which would freeze the page.
 */
self.onmessage = (event) => {
  const { id, message } = event.data;
  try {
    const scheme = schemeById(id);
    if (!scheme) throw new Error('Unknown scheme ' + id);
    self.postMessage({ ok: true, result: measureScheme(scheme, new Uint8Array(message)) });
  } catch (error) {
    self.postMessage({ ok: false, id, error: error.message });
  }
};
