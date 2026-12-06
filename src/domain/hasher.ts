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
  sha256Hex: (input: string) => Promise<string>;
  randomBytes: (size: number) => Promise<Uint8Array>;
  iterations?: number;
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

async function deriveIteratedDigest(
  sha256Hex: (input: string) => Promise<string>,
  password: string,
  saltHex: string,
  iterations: number
): Promise<string> {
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
        deps.sha256Hex,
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
      const computed = await deriveIteratedDigest(
        deps.sha256Hex,
        password,
        parsed.saltHex,
        parsed.iterations
      );
      return constantTimeEqual(computed, parsed.digestHex);
    },
  };
}
