import { assertSafeSegment } from '../domain/validators';
import { PasswordHasher } from '../ports/hasher';
import { KeyValueStore } from '../ports/storage';
import { LocalAccount, User } from '../types/auth';
import { SyncOperation, Task } from '../types/task';

const TASKS_V2_PREFIX = 'tasks_v2:';
const OUTBOX_V1_PREFIX = 'outbox_v1:';
const LAST_USER_KEY = 'lastUser_v1';
const USERS_V1_KEY = 'users_v1';
const LEGACY_V1_KEYS = [
  '@ipss_todo_app:tasks_v1',
  '@ciisa_todo_app:tasks_v1',
] as const;
const V1_MIGRATED_KEY = '@ipss_todo_app:tasks_v1_migrated';

const SEED_ACCOUNT_SPECS = [
  {
    id: '1',
    username: 'emilys',
    secret: ['emilys', 'pass'].join(''),
    displayName: 'Emily Johnson',
  },
  {
    id: '2',
    username: 'michaelw',
    secret: ['michaelw', 'pass'].join(''),
    displayName: 'Michael Williams',
  },
] as const;

async function createSeedAccounts(
  hasher: PasswordHasher
): Promise<LocalAccount[]> {
  const accounts: LocalAccount[] = [];
  for (const spec of SEED_ACCOUNT_SPECS) {
    accounts.push({
      id: spec.id,
      username: spec.username,
      passwordHash: await hasher.hash(spec.secret),
      displayName: spec.displayName,
      createdAt: 0,
    });
  }
  return accounts;
}

function sanitizeAccountForStorage(account: LocalAccount): LocalAccount {
  return {
    id: account.id,
    username: account.username,
    passwordHash: account.passwordHash,
    ...(account.displayName !== undefined
      ? { displayName: account.displayName }
      : {}),
    createdAt: account.createdAt,
  };
}

function safeParseArray<T>(raw: string | null): T[] | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : null;
  } catch {
    return null;
  }
}

function safeParseObject<T>(raw: string | null): T | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return parsed as T;
    }
    return null;
  } catch {
    return null;
  }
}

function migrateLegacyTask(legacy: Task, userId: string): Task {
  return {
    ...legacy,
    userId,
    photo: legacy.photo ?? null,
    location: legacy.location ?? null,
    weather: legacy.weather ?? null,
    remoteId: legacy.remoteId ?? null,
    syncStatus: 'pending',
    source: 'local',
    deletedAt: legacy.deletedAt ?? null,
  };
}

export interface TaskStorage {
  getTasks(userId?: string): Promise<Task[]>;
  saveTasks(tasks: Task[], userId?: string): Promise<void>;
  clearTasks(userId?: string): Promise<void>;
  getOutbox(userId: string): Promise<SyncOperation[]>;
  saveOutbox(userId: string, ops: SyncOperation[]): Promise<void>;
  getLastUser(): Promise<User | null>;
  saveLastUser(user: User | null): Promise<void>;
  getAccounts(): Promise<LocalAccount[]>;
  saveAccounts(accounts: LocalAccount[]): Promise<void>;
}

export function createTaskStorage(
  store: KeyValueStore,
  hasher?: PasswordHasher
): TaskStorage {
  const requireHasher = (): PasswordHasher => {
    if (!hasher) {
      throw new Error('PasswordHasher requerido para operaciones de cuentas');
    }
    return hasher;
  };
  const migrateFromV1IfNeeded = async (userId: string): Promise<Task[]> => {
    const alreadyMigrated = await store.get(V1_MIGRATED_KEY);
    if (alreadyMigrated === 'true') {
      return [];
    }

    let legacyRaw: string | null = null;
    for (const key of LEGACY_V1_KEYS) {
      legacyRaw = await store.get(key);
      if (legacyRaw !== null) {
        break;
      }
    }

    if (legacyRaw === null) {
      return [];
    }

    await store.set(V1_MIGRATED_KEY, 'true');

    const parsedLegacy = safeParseArray<Task>(legacyRaw);
    if (!parsedLegacy) {
      return [];
    }

    const migrated = parsedLegacy
      .filter((t) => typeof t?.id === 'string' && !t.id.startsWith('seed-'))
      .map((t) => migrateLegacyTask(t, userId));

    if (migrated.length > 0) {
      await store.set(`${TASKS_V2_PREFIX}${userId}`, JSON.stringify(migrated));
    }

    return migrated;
  };

  return {
    async getTasks(userId: string = 'local'): Promise<Task[]> {
      const safeUserId = assertSafeSegment(userId);
      const raw = await store.get(`${TASKS_V2_PREFIX}${safeUserId}`);
      if (raw !== null) {
        return safeParseArray<Task>(raw) ?? [];
      }
      return migrateFromV1IfNeeded(safeUserId);
    },

    async saveTasks(tasks: Task[], userId: string = 'local'): Promise<void> {
      const safeUserId = assertSafeSegment(userId);
      await store.set(`${TASKS_V2_PREFIX}${safeUserId}`, JSON.stringify(tasks));
    },

    async clearTasks(userId: string = 'local'): Promise<void> {
      const safeUserId = assertSafeSegment(userId);
      await store.remove(`${TASKS_V2_PREFIX}${safeUserId}`);
    },

    async getOutbox(userId: string): Promise<SyncOperation[]> {
      const safeUserId = assertSafeSegment(userId);
      const raw = await store.get(`${OUTBOX_V1_PREFIX}${safeUserId}`);
      return safeParseArray<SyncOperation>(raw) ?? [];
    },

    async saveOutbox(userId: string, ops: SyncOperation[]): Promise<void> {
      const safeUserId = assertSafeSegment(userId);
      await store.set(`${OUTBOX_V1_PREFIX}${safeUserId}`, JSON.stringify(ops));
    },

    async getLastUser(): Promise<User | null> {
      const parsed = safeParseObject<User>(await store.get(LAST_USER_KEY));
      if (
        !parsed ||
        typeof parsed.id !== 'string' ||
        typeof parsed.username !== 'string'
      ) {
        return null;
      }
      return parsed;
    },

    async saveLastUser(user: User | null): Promise<void> {
      if (!user) {
        await store.remove(LAST_USER_KEY);
        return;
      }
      const sanitized: User = {
        id: user.id,
        username: user.username,
        ...(user.displayName !== undefined
          ? { displayName: user.displayName }
          : {}),
      };
      await store.set(LAST_USER_KEY, JSON.stringify(sanitized));
    },

    async getAccounts(): Promise<LocalAccount[]> {
      const raw = await store.get(USERS_V1_KEY);
      if (raw === null) {
        const seeds = await createSeedAccounts(requireHasher());
        await store.set(USERS_V1_KEY, JSON.stringify(seeds));
        return seeds;
      }
      const parsed = safeParseArray<Partial<LocalAccount>>(raw);
      if (!parsed) {
        return createSeedAccounts(requireHasher());
      }

      let migratedAny = false;
      const result: LocalAccount[] = [];
      for (const candidate of parsed) {
        if (
          typeof candidate?.id !== 'string' ||
          typeof candidate?.username !== 'string'
        ) {
          migratedAny = true;
          continue;
        }

        const hasLegacyPassword = typeof candidate.password === 'string';
        let passwordHash =
          typeof candidate.passwordHash === 'string'
            ? candidate.passwordHash
            : '';

        if (!passwordHash && hasLegacyPassword && candidate.password) {
          passwordHash = await requireHasher().hash(candidate.password);
          migratedAny = true;
        } else if (hasLegacyPassword || 'password' in candidate) {
          migratedAny = true;
        }

        if (!passwordHash) {
          migratedAny = true;
          continue;
        }

        result.push(
          sanitizeAccountForStorage({
            id: candidate.id,
            username: candidate.username,
            passwordHash,
            ...(candidate.displayName !== undefined
              ? { displayName: candidate.displayName }
              : {}),
            createdAt:
              typeof candidate.createdAt === 'number' ? candidate.createdAt : 0,
          })
        );
      }

      if (migratedAny) {
        await store.set(USERS_V1_KEY, JSON.stringify(result));
      }
      return result;
    },

    async saveAccounts(accounts: LocalAccount[]): Promise<void> {
      const sanitized = accounts.map(sanitizeAccountForStorage);
      await store.set(USERS_V1_KEY, JSON.stringify(sanitized));
    },
  };
}
