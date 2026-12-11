import { describe, expect, it } from 'bun:test';
import { mapCameraError } from '../services/photoService';
import { isAppError } from '../domain/errors';
import { createLocationService } from '../services/locationService';
import { FakeClock } from './fakes/FakeClock';
import { FakeDebugLogger } from './fakes/FakeDebugLogger';
import { FakeLocation } from './fakes/FakeLocation';

describe('Fase 4 — Debugging Fixes TDD', () => {
  it('mapCameraError convierte errores nativos de simulador/emulador en AppError CAMERA_UNAVAILABLE', () => {
    const simErr = new Error('Camera not available on simulator');
    const mapped = mapCameraError(simErr);

    expect(isAppError(mapped)).toBe(true);
    expect(mapped.code).toBe('CAMERA_UNAVAILABLE');
  });

  it('locationService captura rechazo nativo de servicesEnabled() y lanza LOCATION_UNAVAILABLE', async () => {
    const clock = new FakeClock(1_000);
    const logger = new FakeDebugLogger(clock, true);
    const permissions = { ensure: async () => 'granted' as const };
    const locationPort = new FakeLocation();
    locationPort.servicesEnabled = async () => {
      throw new Error('Location services check failed: Play Services unavailable');
    };

    const service = createLocationService({
      locationPort,
      permissions,
      clock,
      logger,
    });

    await expect(service.captureCurrentLocation()).rejects.toMatchObject({
      code: 'LOCATION_UNAVAILABLE',
    });
    expect(logger.events.some((e) => e.category === 'location' && e.level === 'warn')).toBe(
      true
    );
  });

  it('locationService registra evento de rendimiento con DebugLogger cuando captura ubicación', async () => {
    const clock = new FakeClock(5_000);
    const logger = new FakeDebugLogger(clock, true);
    const permissions = { ensure: async () => 'granted' as const };
    const locationPort = new FakeLocation();
    locationPort.getCurrentPosition = async () => ({
      latitude: -33.4489,
      longitude: -70.6693,
      accuracy: 12,
    });

    const service = createLocationService({
      locationPort,
      permissions,
      clock,
      logger,
    });

    const loc = await service.captureCurrentLocation();
    expect(loc.latitude).toBe(-33.4489);
    expect(
      logger.events.some(
        (e) =>
          e.category === 'location' &&
          e.level === 'info' &&
          typeof e.meta?.durationMs === 'number'
      )
    ).toBe(true);
  });
});
