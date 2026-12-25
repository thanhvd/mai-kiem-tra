/*
 * Randomness from outside core. `crypto.randomUUID` needs a secure page, which a phone that opens
 * the dev server over the local network does not have. `getRandomValues` works everywhere.
 */

export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function newSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}
