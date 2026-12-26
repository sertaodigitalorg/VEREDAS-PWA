import { resolveCoreUrl, SupervisorService } from './supervisor.service';

describe('SupervisorService session persistence', () => {
  let service: SupervisorService;
  const originalFetch = window.fetch;

  beforeEach(() => {
    service = new SupervisorService();
    localStorage.clear();
    sessionStorage.clear();
    document.documentElement.dataset['portal'] = 'supervisor';
  });

  afterEach(() => {
    window.fetch = originalFetch;
    delete document.documentElement.dataset['portal'];
    localStorage.clear();
    sessionStorage.clear();
  });

  it('restores a manager token after a reload/new page lifecycle', async () => {
    document.documentElement.dataset['portal'] = 'manager';
    window.fetch = jasmine.createSpy('fetch').and.returnValue(
      Promise.resolve(new Response(JSON.stringify({
        accessToken: 'a'.repeat(64),
        expiresAt: '2099-01-01T00:00:00+00:00',
        supervisor: { id: 7, fullName: 'Gestor', username: 'gestor', isManager: true },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } })),
    );

    const loggedIn = await service.login('gestor', 'secret123');
    expect(loggedIn.isManager).toBeTrue();
    expect(localStorage.getItem('veredas-manager-token')).toBe('a'.repeat(64));

    window.fetch = jasmine.createSpy('fetch').and.returnValue(
      Promise.resolve(new Response(JSON.stringify({
        supervisor: { id: 7, fullName: 'Gestor', username: 'gestor', isManager: true },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } })),
    );

    const restored = await new SupervisorService().restoreSession();
    expect(restored?.username).toBe('gestor');
    expect(sessionStorage.length).toBe(0);
  });

  it('uses the public origin outside local development', () => {
    expect(resolveCoreUrl({
      hostname: 'veredas.example.org',
      origin: 'https://veredas.example.org',
      protocol: 'https:',
    })).toBe('https://veredas.example.org');
    expect(resolveCoreUrl({
      hostname: 'localhost',
      origin: 'http://localhost:4405',
      protocol: 'http:',
    })).toBe('http://localhost:8000');
  });

  it('migrates a legacy sessionStorage token without forcing login', async () => {
    sessionStorage.setItem('veredas-supervisor-token', 'b'.repeat(64));
    window.fetch = jasmine.createSpy('fetch').and.returnValue(
      Promise.resolve(new Response(JSON.stringify({
        supervisor: { id: 8, fullName: 'Supervisor', username: 'supervisor' },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } })),
    );

    const restored = await service.restoreSession();
    expect(restored?.username).toBe('supervisor');
    expect(localStorage.getItem('veredas-supervisor-token')).toBe('b'.repeat(64));
    expect(sessionStorage.getItem('veredas-supervisor-token')).toBeNull();
  });

  it('clears persistent and legacy tokens after a rejected session', async () => {
    localStorage.setItem('veredas-supervisor-token', 'c'.repeat(64));
    sessionStorage.setItem('veredas-manager-token', 'd'.repeat(64));
    window.fetch = jasmine.createSpy('fetch').and.returnValue(
      Promise.resolve(new Response(JSON.stringify({ message: 'expired' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })),
    );

    expect(await service.restoreSession()).toBeNull();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });
});
