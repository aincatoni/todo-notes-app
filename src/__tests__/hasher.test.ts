import { describe, it, expect } from 'bun:test';
import {
  DEFAULT_HASH_ITERATIONS,
  constantTimeEqual,
  createSha256PasswordHasher,
  sha256HexSync,
} from '../domain/hasher';

function bunSha256Hex(input: string): Promise<string> {
  const digest = new Bun.CryptoHasher('sha256').update(input).digest('hex');
  return Promise.resolve(digest);
}

function createCounterRandomBytes() {
  let seq = 1;
  return (size: number): Promise<Uint8Array> => {
    const bytes = new Uint8Array(size);
    for (let i = 0; i < size; i += 1) {
      bytes[i] = (seq * 31 + i * 17) & 0xff;
    }
    seq += 1;
    return Promise.resolve(bytes);
  };
}

describe('PasswordHasher (R26, sha256 + salt iterado)', () => {
  it('genera formato sha256$<iter>$<saltHex>$<digestHex> con 10.000 iteraciones y salt de 16 bytes por defecto', async () => {
    const hasher = createSha256PasswordHasher({
      sha256Hex: bunSha256Hex,
      randomBytes: createCounterRandomBytes(),
    });

    const hashed = await hasher.hash('claveSegura123');
    const parts = hashed.split('$');

    expect(parts).toHaveLength(4);
    expect(parts[0]).toBe('sha256');
    expect(parts[1]).toBe(String(DEFAULT_HASH_ITERATIONS));
    expect(DEFAULT_HASH_ITERATIONS).toBe(10_000);
    expect(parts[2]).toMatch(/^[0-9a-f]{32}$/);
    expect(parts[3]).toMatch(/^[0-9a-f]{64}$/);
  });

  it('produce salts y hashes distintos para la misma contraseña', async () => {
    const hasher = createSha256PasswordHasher({
      sha256Hex: bunSha256Hex,
      randomBytes: createCounterRandomBytes(),
      iterations: 20,
    });

    const h1 = await hasher.hash('mismaClave');
    const h2 = await hasher.hash('mismaClave');

    expect(h1).not.toBe(h2);
    expect(h1.split('$')[2]).not.toBe(h2.split('$')[2]);
    expect(await hasher.verify('mismaClave', h1)).toBe(true);
    expect(await hasher.verify('mismaClave', h2)).toBe(true);
  });

  it('verifica positivamente la clave correcta y rechaza claves incorrectas', async () => {
    const hasher = createSha256PasswordHasher({
      sha256Hex: bunSha256Hex,
      randomBytes: createCounterRandomBytes(),
      iterations: 25,
    });

    const stored = await hasher.hash('emilyspass');

    expect(await hasher.verify('emilyspass', stored)).toBe(true);
    expect(await hasher.verify('emilyspass ', stored)).toBe(false);
    expect(await hasher.verify('Emilyspass', stored)).toBe(false);
    expect(await hasher.verify('otraClave', stored)).toBe(false);
    expect(await hasher.verify('', stored)).toBe(false);
  });

  it('rechaza hashes malformados o parámetros inválidos sin lanzar excepción', async () => {
    const hasher = createSha256PasswordHasher({
      sha256Hex: bunSha256Hex,
      randomBytes: createCounterRandomBytes(),
      iterations: 16,
    });

    const valid = await hasher.hash('secret123');
    const [, iter, salt, digest] = valid.split('$');

    const malformedCases = [
      '',
      'secret123',
      'sha256$16$abc',
      'sha256$16$abc$def$extra',
      `md5$${iter}$${salt}$${digest}`,
      `sha256$0$${salt}$${digest}`,
      `sha256$-5$${salt}$${digest}`,
      `sha256$abc$${salt}$${digest}`,
      `sha256$999999999$${salt}$${digest}`,
      `sha256$${iter}$not-hex-salt$${digest}`,
      `sha256$${iter}$abcd$${digest}`,
      `sha256$${iter}$${salt}$zzzz`,
      `sha256$${iter}$${salt}$${digest.slice(0, 62)}`,
    ];

    for (const bad of malformedCases) {
      expect(await hasher.verify('secret123', bad)).toBe(false);
    }
  });

  it('constantTimeEqual compara cadenas en tiempo constante', () => {
    expect(constantTimeEqual('abcdef', 'abcdef')).toBe(true);
    expect(constantTimeEqual('abcdef', 'abcdeg')).toBe(false);
    expect(constantTimeEqual('abcdef', 'abcde')).toBe(false);
    expect(constantTimeEqual('', '')).toBe(true);
  });

  it('sha256HexSync coincide bit a bit con Bun.CryptoHasher en bordes de bloque y UTF-8', async () => {
    const cases = [
      '',
      'abc',
      'a'.repeat(55),
      'a'.repeat(56),
      'a'.repeat(63),
      'a'.repeat(64),
      'a'.repeat(65),
      'a'.repeat(127),
      'a'.repeat(128),
      'a'.repeat(500),
      'ContraseñañÁéÍóÚ🥓💙',
    ];

    for (const input of cases) {
      const expected = await bunSha256Hex(input);
      expect(sha256HexSync(input)).toBe(expected);
    }
  });

  it('compatibilidad cruzada de 10.000 iteraciones entre sha256HexSync y sha256Hex asíncrono', async () => {
    const fixedSalt = new Uint8Array(16).fill(0xab);
    const fixedRandom = () => Promise.resolve(fixedSalt);

    const syncHasher = createSha256PasswordHasher({
      sha256HexSync,
      randomBytes: fixedRandom,
    });
    const asyncHasher = createSha256PasswordHasher({
      sha256Hex: bunSha256Hex,
      randomBytes: fixedRandom,
    });

    const syncHash = await syncHasher.hash('ClavePrueba2026!');
    const asyncHash = await asyncHasher.hash('ClavePrueba2026!');

    expect(syncHash).toBe(asyncHash);
    expect(await asyncHasher.verify('ClavePrueba2026!', syncHash)).toBe(true);
    expect(await syncHasher.verify('ClavePrueba2026!', asyncHash)).toBe(true);
    expect(await syncHasher.verify('OtraClave!', syncHash)).toBe(false);
  });
});
