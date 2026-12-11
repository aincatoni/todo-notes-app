import * as Crypto from 'expo-crypto';
import {
  DEFAULT_HASH_ITERATIONS,
  createSha256PasswordHasher,
  sha256HexSync,
} from '../domain/hasher';
import { PasswordHasher } from '../ports/hasher';

export const expoPasswordHasher: PasswordHasher = createSha256PasswordHasher({
  iterations: DEFAULT_HASH_ITERATIONS,
  sha256HexSync,
  sha256Hex: (input: string) =>
    Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, input),
  randomBytes: (size: number) => Crypto.getRandomBytesAsync(size),
});
