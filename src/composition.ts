import { asyncStorageStore } from './adapters/asyncStorageStore';
import { devLogger } from './adapters/devLogger';
import { expoCamera } from './adapters/expoCamera';
import { expoLocation } from './adapters/expoLocation';
import { expoNetwork } from './adapters/expoNetwork';
import { expoPasswordHasher } from './adapters/expoPasswordHasher';
import { expoPermissions } from './adapters/expoPermissions';
import { fileSystemPhotos } from './adapters/fileSystemPhotos';
import { createHttpClient } from './adapters/http';
import { secureSessionStore } from './adapters/secureSessionStore';
import { systemClock } from './adapters/systemClock';
import { createLocalAuthApi } from './api/authApi';
import { IdGenerator } from './ports/idGenerator';
import { AuthService, createAuthService } from './services/authService';
import { createTaskStorage } from './storage/taskStorage';

export const debugLogger = devLogger;
export const passwordHasher = expoPasswordHasher;
export const taskStorage = createTaskStorage(asyncStorageStore, passwordHasher);
export const secureStore = secureSessionStore;
export const networkPort = expoNetwork;
export const permissionPort = expoPermissions;
export const cameraPort = expoCamera;
export const photoFilesPort = fileSystemPhotos;
export const locationPort = expoLocation;
export const clock = systemClock;

const accountIdGenerator: IdGenerator = {
  next: () => `user_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
};

let authServiceInstance: AuthService;

export const httpClient = createHttpClient({
  network: networkPort,
  clock,
  ownHosts: ['dummyjson.com'],
  getAccessToken: () => authServiceInstance.getAccessToken(),
  onUnauthorized: () => authServiceInstance.handleUnauthorized(),
});

export const authApi = createLocalAuthApi({
  taskStorage,
  clock,
  hasher: passwordHasher,
});

authServiceInstance = createAuthService({
  authApi,
  secureStore,
  taskStorage,
  network: networkPort,
  clock,
  idGenerator: accountIdGenerator,
  hasher: passwordHasher,
});

export const authService = authServiceInstance;
