import { PasswordHasher } from '../ports/hasher';

export const HASH_ALGORITHM = 'sha256';
export const DEFAULT_HASH_ITERATIONS = 10_000;
export const SALT_BYTES = 16;
export const MAX_HASH_ITERATIONS = 500_000;

const EXPECTED_SALT_HEX_LEN = SALT_BYTES * 2;
const EXPECTED_DIGEST_HEX_LEN = 64;
const HEX_PATTERN = /^[0-9a-f]+$/i;

export interface ParsedPasswordHash {
  algorithm: typeof HASH_ALGORITHM;
  iterations: number;
  saltHex: string;
  digestHex: string;
}

export interface Sha256HasherDeps {
  sha256Hex?: (input: string) => Promise<string>;
  sha256HexSync?: (input: string) => string;
  randomBytes: (size: number) => Promise<Uint8Array>;
  iterations?: number;
}

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const SHA256_W = new Uint32Array(64);

function utf8ToBytes(input: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < input.length; i += 1) {
    let code = input.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (
      code >= 0xd800 &&
      code <= 0xdbff &&
      i + 1 < input.length
    ) {
      const next = input.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = 0x10000 + ((code & 0x3ff) << 10) + (next & 0x3ff);
        bytes.push(
          0xf0 | (code >> 18),
          0x80 | ((code >> 12) & 0x3f),
          0x80 | ((code >> 6) & 0x3f),
          0x80 | (code & 0x3f)
        );
        i += 1;
      } else {
        bytes.push(0xef, 0xbf, 0xbd);
      }
    } else if (code >= 0xd800 && code <= 0xdfff) {
      bytes.push(0xef, 0xbf, 0xbd);
    } else {
      bytes.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    }
  }
  return bytes;
}

function rotr(value: number, shift: number): number {
  return (value >>> shift) | (value << (32 - shift));
}

function wordToHex(word: number): string {
  return (word >>> 0).toString(16).padStart(8, '0');
}

/** Computes a lowercase hexadecimal SHA-256 digest synchronously (FIPS 180-4 / RFC 6234). */
export function sha256HexSync(input: string): string {
  const bytes = utf8ToBytes(input);
  const origLen = bytes.length;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) {
    bytes.push(0);
  }

  const bitLen = origLen * 8;
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  bytes.push(
    (hi >>> 24) & 0xff,
    (hi >>> 16) & 0xff,
    (hi >>> 8) & 0xff,
    hi & 0xff,
    (lo >>> 24) & 0xff,
    (lo >>> 16) & 0xff,
    (lo >>> 8) & 0xff,
    lo & 0xff
  );

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  for (let offset = 0; offset < bytes.length; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      const idx = offset + i * 4;
      SHA256_W[i] =
        ((bytes[idx] << 24) |
          (bytes[idx + 1] << 16) |
          (bytes[idx + 2] << 8) |
          bytes[idx + 3]) >>>
        0;
    }

    for (let i = 16; i < 64; i += 1) {
      const w15 = SHA256_W[i - 15];
      const w2 = SHA256_W[i - 2];
      const s0 = rotr(w15, 7) ^ rotr(w15, 18) ^ (w15 >>> 3);
      const s1 = rotr(w2, 17) ^ rotr(w2, 19) ^ (w2 >>> 10);
      SHA256_W[i] = (SHA256_W[i - 16] + s0 + SHA256_W[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + SHA256_W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return (
    wordToHex(h0) +
    wordToHex(h1) +
    wordToHex(h2) +
    wordToHex(h3) +
    wordToHex(h4) +
    wordToHex(h5) +
    wordToHex(h6) +
    wordToHex(h7)
  );
}

/** Converts a byte array into a lowercase hexadecimal string. */
export function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

/** Compares two strings in constant time with respect to character contents. */
export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** Parses and validates a stored password hash in `sha256$<iter>$<salt>$<digest>` format. */
export function parsePasswordHash(stored: string): ParsedPasswordHash | null {
  if (typeof stored !== 'string' || stored.length === 0) {
    return null;
  }
  const parts = stored.split('$');
  if (parts.length !== 4) {
    return null;
  }

  const [algorithm, iterStr, saltHex, digestHex] = parts;
  if (algorithm !== HASH_ALGORITHM) {
    return null;
  }

  if (!/^[1-9]\d*$/.test(iterStr)) {
    return null;
  }
  const iterations = Number(iterStr);
  if (
    !Number.isSafeInteger(iterations) ||
    iterations < 1 ||
    iterations > MAX_HASH_ITERATIONS
  ) {
    return null;
  }

  if (
    saltHex.length !== EXPECTED_SALT_HEX_LEN ||
    !HEX_PATTERN.test(saltHex)
  ) {
    return null;
  }

  if (
    digestHex.length !== EXPECTED_DIGEST_HEX_LEN ||
    !HEX_PATTERN.test(digestHex)
  ) {
    return null;
  }

  return {
    algorithm: HASH_ALGORITHM,
    iterations,
    saltHex: saltHex.toLowerCase(),
    digestHex: digestHex.toLowerCase(),
  };
}

function deriveIteratedDigestSync(
  sha256HexSyncFn: (input: string) => string,
  password: string,
  saltHex: string,
  iterations: number
): string {
  let digest = sha256HexSyncFn(`${saltHex}:${password}`).toLowerCase();
  for (let i = 1; i < iterations; i += 1) {
    digest = sha256HexSyncFn(`${digest}:${saltHex}`).toLowerCase();
  }
  return digest;
}

async function deriveIteratedDigest(
  deps: Sha256HasherDeps,
  password: string,
  saltHex: string,
  iterations: number
): Promise<string> {
  if (deps.sha256HexSync) {
    return deriveIteratedDigestSync(
      deps.sha256HexSync,
      password,
      saltHex,
      iterations
    );
  }
  const sha256Hex = deps.sha256Hex!;
  let digest = (await sha256Hex(`${saltHex}:${password}`)).toLowerCase();
  for (let i = 1; i < iterations; i += 1) {
    digest = (await sha256Hex(`${digest}:${saltHex}`)).toLowerCase();
  }
  return digest;
}

/** Creates a salted, iterated SHA-256 PasswordHasher backed by injected crypto primitives. */
export function createSha256PasswordHasher(
  deps: Sha256HasherDeps
): PasswordHasher {
  if (!deps.sha256HexSync && !deps.sha256Hex) {
    throw new TypeError('Sha256HasherDeps requires sha256HexSync or sha256Hex');
  }

  const iterations = deps.iterations ?? DEFAULT_HASH_ITERATIONS;
  if (
    !Number.isSafeInteger(iterations) ||
    iterations < 1 ||
    iterations > MAX_HASH_ITERATIONS
  ) {
    throw new RangeError('Invalid password hash iterations');
  }

  return {
    async hash(password: string): Promise<string> {
      const saltBytes = await deps.randomBytes(SALT_BYTES);
      const saltHex = bytesToHex(saltBytes).toLowerCase();
      const digestHex = await deriveIteratedDigest(
        deps,
        password,
        saltHex,
        iterations
      );
      return `${HASH_ALGORITHM}$${iterations}$${saltHex}$${digestHex}`;
    },

    async verify(password: string, storedHash: string): Promise<boolean> {
      const parsed = parsePasswordHash(storedHash);
      if (!parsed) {
        return false;
      }
      await Promise.resolve();
      const computed = await deriveIteratedDigest(
        deps,
        password,
        parsed.saltHex,
        parsed.iterations
      );
      return constantTimeEqual(computed, parsed.digestHex);
    },
  };
}
