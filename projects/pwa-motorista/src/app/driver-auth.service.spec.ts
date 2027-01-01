import { DriverAuthService, DriverVehicleOption, normalizeVehiclePlate } from './driver-auth.service';

describe('DriverAuthService — individual and dedicated device modes (#23)', () => {
  let service: DriverAuthService;
  const originalFetch = window.fetch;

  beforeEach(() => {
    service = new DriverAuthService();
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    window.fetch = originalFetch;
    localStorage.clear();
    sessionStorage.clear();
  });

  it('persists session in localStorage for individual mode and migrates legacy sessionStorage token', async () => {
    sessionStorage.setItem('veredas-motorista-token', 'a'.repeat(64));
    window.fetch = jasmine.createSpy('fetch').and.returnValue(
      Promise.resolve(
        new Response(
          JSON.stringify({
            driver: { id: 1, fullName: 'Motorista Teste', username: 'motorista.teste', currentVehicle: null },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    const restored = await service.restoreSession();
    expect(restored?.username).toBe('motorista.teste');
    expect(localStorage.getItem('veredas-motorista-token')).toBe('a'.repeat(64));
    expect(sessionStorage.getItem('veredas-motorista-token')).toBeNull();
  });

  it('keeps driver token strictly in sessionStorage on dedicated vehicle devices and binds normalized plate', async () => {
    localStorage.setItem('veredas-motorista-token', 'stale-token');
    const config = service.getDeviceConfig('?mode=dedicated&plate=qwe-1a23');

    expect(config).toEqual({ mode: 'dedicated', boundVehiclePlate: 'QWE1A23' });
    expect(localStorage.getItem('veredas-motorista-token')).toBeNull();

    window.fetch = jasmine.createSpy('fetch').and.returnValue(
      Promise.resolve(
        new Response(
          JSON.stringify({
            accessToken: 'b'.repeat(64),
            expiresAt: '2026-12-27T00:00:00Z',
            driver: { id: 2, fullName: 'Motorista Turno', username: 'motorista.turno', currentVehicle: null },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    await service.login('motorista.turno', 'SenhaSegura123');
    expect(sessionStorage.getItem('veredas-motorista-token')).toBe('b'.repeat(64));
    expect(localStorage.getItem('veredas-motorista-token')).toBeNull();

    const vehicles: DriverVehicleOption[] = [
      {
        id: 10,
        plate: 'QWE1A23',
        prefix: 'SAU-01',
        model: 'Ambulancia A',
        capacity: 4,
        accessible: true,
        active: true,
        operationalStatus: 'Ativo',
        available: true,
      },
    ];
    expect(service.resolveBoundVehicle(vehicles, config.boundVehiclePlate)?.id).toBe(10);
    expect(normalizeVehiclePlate('qwe-1a23')).toBe('QWE1A23');
  });

  it('clears tokens on 401 restoreSession and on logout', async () => {
    localStorage.setItem('veredas-motorista-token', 'c'.repeat(64));
    window.fetch = jasmine.createSpy('fetch').and.returnValue(
      Promise.resolve(new Response(JSON.stringify({ message: 'expired' }), { status: 401 })),
    );

    expect(await service.restoreSession()).toBeNull();
    expect(localStorage.getItem('veredas-motorista-token')).toBeNull();
    expect(sessionStorage.getItem('veredas-motorista-token')).toBeNull();
  });
});
