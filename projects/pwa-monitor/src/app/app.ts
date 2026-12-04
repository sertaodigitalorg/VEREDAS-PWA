import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ResolvedRoleContext, resolveRoleContext } from 'pwa-shell';
import {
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
  protected readonly title = 'PWA Supervisor';
  protected readonly supervisor = signal<SupervisorIdentity | null>(null);
  protected readonly context = signal<ResolvedRoleContext | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);
  protected readonly contextError = signal<string | null>(null);
  protected readonly driverSuccess = signal<string | null>(null);
  protected readonly vehicleSuccess = signal<string | null>(null);
  protected readonly dataError = signal<string | null>(null);
  protected readonly presenceError = signal<string | null>(null);
  protected readonly dataLoading = signal(false);
  protected readonly drivers = signal<SupervisorDriver[]>([]);
  protected readonly vehicles = signal<SupervisorVehicle[]>([]);
  protected readonly activeTab = signal<'drivers' | 'vehicles'>('drivers');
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
  protected driver: DriverRegistration = {
    fullName: '',
    cpf: '',
    cnh: '',
    cnhExpiryDate: '',
    username: '',
    password: '',
    operator: '',
  };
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
      this.activeTab.set('drivers');
      this.loading.set(false);
    }
  }

  protected async createDriver(): Promise<void> {
    this.error.set(null);
    this.driverSuccess.set(null);
    this.loading.set(true);

    try {
      this.driverSuccess.set(await this.supervisorService.createDriver(this.driver));
      this.driver = {
        fullName: '',
        cpf: '',
        cnh: '',
        cnhExpiryDate: '',
        username: '',
        password: '',
        operator: '',
      };
      await this.loadOperationalData();
    } catch (error) {
      this.error.set(this.errorMessage(error, 'Nao foi possivel cadastrar o motorista.'));
    } finally {
      this.loading.set(false);
    }
  }

  protected async createVehicle(): Promise<void> {
    this.error.set(null);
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
      await this.loadOperationalData();
    } catch (error) {
      this.error.set(this.errorMessage(error, 'Nao foi possivel cadastrar o veiculo.'));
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

  protected showTab(tab: 'drivers' | 'vehicles'): void {
    this.activeTab.set(tab);
  }

  protected async reloadOperationalData(): Promise<void> {
    await this.loadOperationalData();
  }

  private async loadSupervisorArea(): Promise<void> {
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