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
    service.listDrivers.and.resolveTo([]);
    service.listVehicles.and.resolveTo([]);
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
});
