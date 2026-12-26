import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ResolvedRoleContext, resolveRoleContext } from 'pwa-shell';
import {
  SUPERVISOR_LOGIN_LOGO_URL,
  DriverChecklist,
  DriverLocation,
  ManagementKind,
  ManagementPerson,
  IS_MANAGER_PORTAL,
  DriverRegistration,
  SupervisorDriver,
  SupervisorIdentity,
  SupervisorRegistration,
  SupervisorService,
  SupervisorVehicle,
  VehicleRegistration,
} from './supervisor.service';

@Component({
  selector: 'app-root',
  imports: [CommonModule, FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnDestroy, OnInit {
  protected readonly managerPortal = IS_MANAGER_PORTAL;
  protected readonly title = this.managerPortal ? 'Portal do Gestor' : 'Portal do Supervisor';
  protected readonly loginLogoUrl = signal(SUPERVISOR_LOGIN_LOGO_URL);
  protected readonly supervisor = signal<SupervisorIdentity | null>(null);
  protected readonly context = signal<ResolvedRoleContext | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);
  protected readonly contextError = signal<string | null>(null);
  protected readonly driverSuccess = signal<string | null>(null);
  protected readonly vehicleSuccess = signal<string | null>(null);
  protected readonly registrationError = signal<string | null>(null);
  protected readonly dataError = signal<string | null>(null);
  protected readonly presenceError = signal<string | null>(null);
  protected readonly dataLoading = signal(false);
  protected readonly drivers = signal<SupervisorDriver[]>([]);
  protected readonly vehicles = signal<SupervisorVehicle[]>([]);
  protected readonly activeTab = signal<'monitor' | 'drivers' | 'vehicles' | 'management'>('monitor');
  protected readonly invites = signal<ManagementPerson[]>([]);
  protected readonly supervisorRecords = signal<ManagementPerson[]>([]);
  protected readonly managementBusy = signal(false);
  protected readonly managementError = signal('');
  protected readonly managementStatus = signal('');
  protected readonly monitorFilter = signal<'all' | 'pending' | 'online'>('all');
  protected readonly onlineCount = computed(() => this.drivers().filter((driver) => driver.isOnline).length);
  protected readonly pendingReturns = computed(() => this.drivers().filter((driver) => driver.latestChecklist && !driver.latestChecklist.returnedAt).length);
  protected readonly monitorUpdatedAt = signal<Date | null>(null);
  protected readonly gpsDriver = signal<SupervisorDriver | null>(null);
  protected readonly gpsLocation = signal<DriverLocation | null>(null);
  protected readonly gpsStatus = signal('');
  protected readonly gpsAlerts = computed(() => this.drivers().filter((driver) => driver.gpsAlert));
  private gpsTimer: ReturnType<typeof setInterval> | null = null;
  private gpsRequest: object | null = null;
  protected readonly monitoredDrivers = computed(() => {
    const filter = this.monitorFilter();
    return this.drivers().filter((driver) => {
      if (filter === 'pending') {
        return driver.latestChecklist && !driver.latestChecklist.returnedAt;
      }
      return filter === 'all' || driver.isOnline;
    });
  });
  protected readonly checklistDriver = signal<SupervisorDriver | null>(null);
  protected readonly checklistHistory = signal<DriverChecklist[]>([]);
  protected readonly checklistLoading = signal(false);
  protected readonly checklistError = signal<string | null>(null);
  protected readonly checklistNext = signal<number | null>(null);
  protected readonly totalPickups = signal<number | null>(null);
  protected readonly photoChecklist = signal<number | null>(null);
  protected readonly checklistPhotoUrl = signal<string | null>(null);
  protected readonly checklistPhotoLabel = signal('');
  protected readonly checklistPhotoError = signal<string | null>(null);
  protected readonly checklistPhotoLoading = signal(false);
  protected readonly checklistPhotoNames: Record<string, string> = {
    selfie: 'Selfie do motorista', front: 'Frente', hood: 'Capô', rightSide: 'Lateral direita',
    leftSide: 'Lateral esquerda', trunk: 'Porta-malas', odometer: 'Odômetro',
  };
  private checklistPhotoRequest = 0;
  private checklistRequest = 0;
  private presenceRefreshTimer: ReturnType<typeof setInterval> | null = null;
  private presenceRefreshRunning = false;
  protected view: 'login' | 'register' = 'login';
  protected identifier = '';
  protected password = '';
  protected registration: SupervisorRegistration = {
    fullName: '',
    cpf: '',
    phone: '',
    email: '',
    username: '',
    password: '',
  };
  protected driver = this.emptyDriver();
  protected driverPhoto: File | null = null;
  protected editingDriverId: number | null = null;
  protected vehicle: VehicleRegistration = {
    plate: '',
    prefix: '',
    model: '',
    capacity: 1,
    accessible: false,
    operationalStatus: 'Ativo',
    operator: '',
  };

  constructor(private readonly supervisorService: SupervisorService) {}

  async ngOnInit(): Promise<void> {
    try {
      const supervisor = await this.supervisorService.restoreSession();
      if (supervisor) {
        this.supervisor.set(supervisor);
        await this.loadSupervisorArea();
      }
    } catch (error) {
      this.error.set(this.errorMessage(error, 'Nao foi possivel validar a sessao.'));
    } finally {
      this.loading.set(false);
    }
  }

  ngOnDestroy(): void {
    this.closeDriverGps();
    this.closeChecklistPhotos();
    this.stopPresenceRefresh();
  }

  protected async register(): Promise<void> {
    this.error.set(null);
    this.success.set(null);
    this.loading.set(true);

    try {
      this.success.set(await this.supervisorService.register(this.registration));
      this.identifier = this.registration.username;
      this.password = '';
      this.registration.password = '';
      this.view = 'login';
    } catch (error) {
      this.error.set(this.errorMessage(error, 'Nao foi possivel enviar o cadastro.'));
    } finally {
      this.loading.set(false);
    }
  }

  protected async login(): Promise<void> {
    this.error.set(null);
    this.success.set(null);
    this.loading.set(true);

    try {
      const supervisor = await this.supervisorService.login(this.identifier, this.password);
      this.supervisor.set(supervisor);
      this.password = '';
      await this.loadSupervisorArea();
    } catch (error) {
      this.error.set(
        this.errorMessage(
          error,
          'Confira usuario e senha. O cadastro precisa ser aprovado pela central antes do acesso.',
        ),
      );
    } finally {
      this.loading.set(false);
    }
  }

  protected async logout(): Promise<void> {
    this.closeDriverGps();
    this.closeChecklistPhotos();
    this.stopPresenceRefresh();
    this.loading.set(true);
    this.error.set(null);

    try {
      await this.supervisorService.logout();
    } catch (error) {
      this.error.set(this.errorMessage(error, 'Nao foi possivel encerrar a sessao.'));
    } finally {
      this.supervisor.set(null);
      this.context.set(null);
      this.drivers.set([]);
      this.presenceError.set(null);
      this.vehicles.set([]);
      this.driver = this.emptyDriver();
      this.driverPhoto = null;
      this.editingDriverId = null;
      this.activeTab.set('monitor');
      this.monitorFilter.set('all');
      this.monitorUpdatedAt.set(null);
      this.loading.set(false);
    }
  }

  protected openDriverGps(driver: SupervisorDriver, dialog: HTMLDialogElement): void {
    this.closeDriverGps();
    this.gpsDriver.set(driver);
    this.gpsStatus.set('Consultando GPS…');
    dialog.showModal();
    void this.refreshDriverGps();
    this.gpsTimer = setInterval(() => void this.refreshDriverGps(), 15000);
  }

  protected gpsDirection(heading: number): string {
    const compass = ['Norte', 'Nordeste', 'Leste', 'Sudeste', 'Sul', 'Sudoeste', 'Oeste', 'Noroeste'];
    return compass[Math.round(heading / 45) % compass.length];
  }

  protected closeDriverGps(): void {
    if (this.gpsTimer !== null) clearInterval(this.gpsTimer);
    this.gpsTimer = null;
    this.gpsRequest = null;
    this.gpsDriver.set(null);
    this.gpsLocation.set(null);
  }

  private async refreshDriverGps(): Promise<void> {
    const driver = this.gpsDriver();
    if (!driver || this.gpsRequest) return;
    const request = {};
    this.gpsRequest = request;
    try {
      const { location, alert } = await this.supervisorService.loadDriverLocation(driver.id);
      if (this.gpsRequest !== request) return;
      this.gpsLocation.set(location);
      this.gpsStatus.set(location ? '' : alert === 'paused'
        ? 'O motorista pausou o compartilhamento do GPS.'
        : 'Sem posição compartilhada para uma retirada ativa deste operador.');
    } catch (error) {
      if (this.gpsRequest !== request) return;
      this.gpsLocation.set(null);
      this.gpsStatus.set(this.errorMessage(error, 'Não foi possível consultar o GPS.'));
    } finally {
      if (this.gpsRequest === request) this.gpsRequest = null;
    }
  }

  protected openChecklistHistory(driver: SupervisorDriver, dialog: HTMLDialogElement): void {
    this.closeChecklistPhotos();
    this.totalPickups.set(null);
    this.checklistDriver.set(driver);
    this.checklistHistory.set([]);
    this.checklistNext.set(null);
    dialog.showModal();
    void this.loadChecklistHistory();
  }

  protected async loadChecklistHistory(): Promise<void> {
    const driver = this.checklistDriver();
    if (!driver) {
      return;
    }

    const request = ++this.checklistRequest;
    this.checklistLoading.set(true);
    this.checklistError.set(null);
    try {
      const page = await this.supervisorService.listDriverChecklists(driver.id, this.checklistNext());
      if (request === this.checklistRequest) {
        this.checklistHistory.update((history) => [...history, ...page.checklists]);
        this.checklistNext.set(page.nextBefore);
        this.totalPickups.set(page.totalPickups);
      }
    } catch (error) {
      if (request === this.checklistRequest) {
        this.checklistError.set(error instanceof Error ? error.message : 'Não foi possível carregar os checklists.');
      }
    } finally {
      if (request === this.checklistRequest) {
        this.checklistLoading.set(false);
      }
    }
  }

  protected toggleChecklistPhotos(id: number): void {
    const isOpen = this.photoChecklist() === id;
    this.closeChecklistPhotos();
    this.photoChecklist.set(isOpen ? null : id);
  }

  protected closeChecklistPhotos(): void {
    this.clearChecklistPhoto();
    this.photoChecklist.set(null);
  }

  protected async viewChecklistPhoto(id: number, stage: 'departure' | 'return', photo: string): Promise<void> {
    const driver = this.checklistDriver();
    if (!driver) {
      return;
    }
    this.clearChecklistPhoto();
    const request = this.checklistPhotoRequest;
    this.checklistPhotoLabel.set(this.checklistPhotoNames[photo] ?? photo);
    this.checklistPhotoLoading.set(true);
    try {
      const blob = await this.supervisorService.loadChecklistPhoto(driver.id, id, stage, photo);
      if (request === this.checklistPhotoRequest) {
        this.checklistPhotoUrl.set(URL.createObjectURL(blob));
      }
    } catch (error) {
      if (request === this.checklistPhotoRequest) {
        this.checklistPhotoError.set(error instanceof Error ? error.message : 'Não foi possível abrir a foto.');
      }
    } finally {
      if (request === this.checklistPhotoRequest) {
        this.checklistPhotoLoading.set(false);
      }
    }
  }

  private clearChecklistPhoto(): void {
    ++this.checklistPhotoRequest;
    const url = this.checklistPhotoUrl();
    if (url) {
      URL.revokeObjectURL(url);
    }
    this.checklistPhotoUrl.set(null);
    this.checklistPhotoError.set(null);
    this.checklistPhotoLoading.set(false);
  }

  protected openRegistrationForm(dialog: HTMLDialogElement): void {
    this.registrationError.set(null);
    dialog.showModal();
  }

  protected openDriverCreation(dialog: HTMLDialogElement, photoInput: HTMLInputElement): void {
    if (this.editingDriverId !== null) {
      this.driver = this.emptyDriver();
      this.driverPhoto = null;
      photoInput.value = '';
      this.editingDriverId = null;
    }
    this.openRegistrationForm(dialog);
  }

  protected async openDriverEdit(id: number, dialog: HTMLDialogElement, photoInput: HTMLInputElement): Promise<void> {
    this.error.set(null);
    this.loading.set(true);
    try {
      const driver = await this.supervisorService.loadDriver(id);
      if (!dialog.isConnected) {
        return;
      }

      this.driver = driver;
      this.driverPhoto = null;
      photoInput.value = '';
      this.editingDriverId = id;
      this.openRegistrationForm(dialog);
    } catch (error) {
      this.error.set(this.errorMessage(error, 'Não foi possível abrir o cadastro do motorista.'));
    } finally {
      this.loading.set(false);
    }
  }

  protected selectDriverPhoto(input: HTMLInputElement): void {
    this.driverPhoto = input.files?.item(0) ?? null;
    this.registrationError.set(null);
    if (this.driverPhoto && this.driverPhoto.size > 2 * 1024 * 1024) {
      this.driverPhoto = null;
      input.value = '';
      this.registrationError.set('A foto de perfil deve ter até 2 MB.');
    }
  }

  protected async saveDriver(dialog: HTMLDialogElement, photoInput: HTMLInputElement): Promise<void> {
    this.registrationError.set(null);
    this.driverSuccess.set(null);
    this.loading.set(true);

    try {
      this.driverSuccess.set(await this.supervisorService.saveDriver(this.driver, this.editingDriverId, this.driverPhoto));
      this.driver = this.emptyDriver();
      this.driverPhoto = null;
      photoInput.value = '';
      this.editingDriverId = null;
      dialog.close();
      await this.loadOperationalData();
      if (this.supervisor()?.isManager) {
        this.activeTab.set('management');
      }
    } catch (error) {
      this.registrationError.set(this.errorMessage(error, 'Não foi possível salvar os dados do motorista.'));
    } finally {
      this.loading.set(false);
    }
  }

  private emptyDriver(): DriverRegistration {
    return { fullName: '', cpf: '', cnh: '', cnhExpiryDate: '', username: '', password: '', operator: '' };
  }

  protected async createVehicle(dialog: HTMLDialogElement): Promise<void> {
    this.registrationError.set(null);
    this.vehicleSuccess.set(null);
    this.loading.set(true);

    try {
      this.vehicleSuccess.set(await this.supervisorService.createVehicle(this.vehicle));
      this.vehicle = {
        plate: '',
        prefix: '',
        model: '',
        capacity: 1,
        accessible: false,
        operationalStatus: 'Ativo',
        operator: '',
      };
      dialog.close();
      await this.loadOperationalData();
      if (this.supervisor()?.isManager) {
        this.activeTab.set('management');
      }
    } catch (error) {
      this.registrationError.set(this.errorMessage(error, 'Não foi possível cadastrar o veículo.'));
    } finally {
      this.loading.set(false);
    }
  }

  protected showRegistration(): void {
    this.error.set(null);
    this.success.set(null);
    this.view = 'register';
  }

  protected showLogin(): void {
    this.error.set(null);
    this.view = 'login';
  }

  protected showTab(tab: 'monitor' | 'drivers' | 'vehicles' | 'management'): void {
    this.activeTab.set(tab);
    if (tab === 'management') void this.refreshManagement();
  }

  protected async refreshManagement(): Promise<void> {
    if (!this.supervisor()?.isManager || this.managementBusy()) return;
    this.managementBusy.set(true);
    this.managementError.set('');
    try {
      const [{ invites, supervisors }] = await Promise.all([
        this.supervisorService.loadManagement(),
        this.loadOperationalData(),
      ]);
      this.invites.set(invites);
      this.supervisorRecords.set(supervisors);
    } catch (error) {
      this.managementError.set(this.errorMessage(error, 'Não foi possível carregar a gestão.'));
    } finally {
      this.managementBusy.set(false);
    }
  }

  protected async decideAccess(kind: ManagementKind, id: number, name: string, decision: 'approve' | 'remove'): Promise<void> {
    if (!this.supervisor()?.isManager || this.managementBusy()) return;
    if (decision === 'remove' && !window.confirm(`Remover o acesso de ${name}?`)) return;
    this.managementBusy.set(true);
    this.managementError.set('');
    this.managementStatus.set('');
    try {
      this.managementStatus.set(await this.supervisorService.decide(kind, id, decision));
      if (kind === 'drivers') await this.loadOperationalData();
    } catch (error) {
      this.managementError.set(this.errorMessage(error, 'Não foi possível registrar a decisão.'));
      return;
    } finally {
      this.managementBusy.set(false);
    }
    if (kind !== 'drivers') await this.refreshManagement();
  }

  protected async reloadOperationalData(): Promise<void> {
    await this.loadOperationalData();
  }

  private async loadSupervisorArea(): Promise<void> {
    if (this.supervisor()?.isManager && this.activeTab() === 'monitor') {
      this.activeTab.set('management');
      void this.refreshManagement();
    }
    await Promise.all([this.loadContext(), this.loadOperationalData()]);
    this.startPresenceRefresh();
  }

  private async loadOperationalData(): Promise<void> {
    this.dataLoading.set(true);
    this.dataError.set(null);

    try {
      const [drivers, vehicles] = await Promise.all([
        this.supervisorService.listDrivers(),
        this.supervisorService.listVehicles(),
      ]);
      this.drivers.set(drivers);
      this.vehicles.set(vehicles);
      this.monitorUpdatedAt.set(new Date());
      this.presenceError.set(null);
    } catch (error) {
      this.dataError.set(this.errorMessage(error, 'Nao foi possivel carregar motoristas e veiculos.'));
    } finally {
      this.dataLoading.set(false);
    }
  }

  private async loadContext(): Promise<void> {
    this.contextError.set(null);
    try {
      this.context.set(await resolveRoleContext('monitor'));
    } catch {
      this.contextError.set('Sessao ativa, mas nao foi possivel carregar o contexto operacional.');
    }
  }

  private startPresenceRefresh(): void {
    this.stopPresenceRefresh();
    this.presenceRefreshTimer = setInterval(() => {
      if (!this.supervisor() || this.dataLoading() || this.presenceRefreshRunning) {
        return;
      }

      this.presenceRefreshRunning = true;
      this.supervisorService.listDrivers()
        .then((drivers) => {
          this.drivers.set(drivers);
          this.monitorUpdatedAt.set(new Date());
          this.presenceError.set(null);
        })
        .catch((error: unknown) => {
          this.presenceError.set(
            this.errorMessage(error, 'Nao foi possivel atualizar a presenca dos motoristas.'),
          );
        })
        .finally(() => {
          this.presenceRefreshRunning = false;
        });
    }, 30_000);
  }

  private stopPresenceRefresh(): void {
    if (null !== this.presenceRefreshTimer) {
      clearInterval(this.presenceRefreshTimer);
      this.presenceRefreshTimer = null;
    }
  }

  private errorMessage(error: unknown, fallback: string): string {
    if (error instanceof TypeError) {
      return 'Nao foi possivel conectar ao Core. Confira a conexao e tente novamente.';
    }

    return error instanceof Error ? error.message : fallback;
  }
}
