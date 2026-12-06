import { createSha256PasswordHasher } from '../../domain/hasher';
import { PasswordHasher } from '../../ports/hasher';

export class FakePasswordHasher implements PasswordHasher {
  private readonly inner: PasswordHasher;
  private counter = 0;

  constructor(iterations: number = 16) {
    this.inner = createSha256PasswordHasher({
      iterations,
      sha256Hex: (input: string) =>
        Promise.resolve(
          new Bun.CryptoHasher('sha256').update(input).digest('hex')
        ),
      randomBytes: (size: number) => {
        this.counter += 1;
        const seed = this.counter;
        const bytes = new Uint8Array(size);
        for (let i = 0; i < size; i += 1) {
          bytes[i] = (seed * 53 + i * 29) & 0xff;
        }
        return Promise.resolve(bytes);
      },
    });
  }

  hash(password: string): Promise<string> {
    return this.inner.hash(password);
  }

  verify(password: string, storedHash: string): Promise<boolean> {
    return this.inner.verify(password, storedHash);
  }
}
