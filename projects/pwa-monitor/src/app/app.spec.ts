import { ComponentFixture, TestBed } from '@angular/core/testing';

import { App } from './app';
import { SupervisorService } from './supervisor.service';

describe('Manager operational shortcuts', () => {
  let fixture: ComponentFixture<App>;
  let service: jasmine.SpyObj<SupervisorService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj<SupervisorService>('SupervisorService', [
      'restoreSession',
      'listDrivers',
      'listVehicles',
      'loadManagement',
    ]);
    service.restoreSession.and.resolveTo({
      id: 1,
      fullName: 'Gestor',
      username: 'gestor',
      isManager: true,
    });
    service.listDrivers.and.resolveTo([
      {
        id: 10,
        fullName: 'Maria Motorista',
        username: 'maria.motorista',
        status: 'Ativo',
        isOnline: true,
        latestChecklist: null,
        currentVehicle: null,
      },
    ]);
    service.listVehicles.and.resolveTo([
      {
        id: 20,
        plate: 'ABC1D23',
        prefix: 'V-01',
        model: 'Van',
        capacity: 12,
        accessible: true,
        operationalStatus: 'Ativo',
      },
    ]);
    service.loadManagement.and.resolveTo({ invites: [], supervisors: [] });

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [{ provide: SupervisorService, useValue: service }],
    }).compileComponents();

    fixture = TestBed.createComponent(App);
    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();
  });

  it('lands on management and exposes driver and vehicle registration shortcuts', () => {
    const element = fixture.nativeElement as HTMLElement;
    const buttons = Array.from(
      element.querySelectorAll<HTMLButtonElement>('.manager-quick-actions button'),
    );

    expect(buttons.map((button) => button.textContent?.trim())).toEqual([
      'Cadastrar motorista',
      'Cadastrar veículo',
    ]);
  });

  it('opens the operational tab from a registration shortcut', () => {
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('.manager-quick-actions button')?.click();
    fixture.detectChanges();

    expect(element.querySelector('[aria-labelledby="driver-dialog-title"]')).not.toBeNull();
  });

  it('shows registered drivers and vehicles in the management tab', () => {
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('Motoristas cadastrados');
    expect(element.textContent).toContain('Maria Motorista');
    expect(element.textContent).toContain('maria.motorista');
    expect(element.textContent).toContain('Veículos cadastrados');
    expect(element.textContent).toContain('V-01 · ABC1D23');
    expect(element.textContent).toContain('Van · 12 lugares');
  });
});

describe('PWA Monitor / Gestor App', () => {
  let fixture: ComponentFixture<App>;

  beforeEach(async () => {
    localStorage.clear();
    spyOn(window, 'fetch').and.callFake(async () =>
      new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 })
    );

    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();

    fixture = TestBed.createComponent(App);
  });

  afterEach(() => {
    fixture?.destroy();
    localStorage.clear();
  });

  it('should create the supervisor/manager root component', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render login state when no supervisor session is active', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toBeTruthy();
  });
});
