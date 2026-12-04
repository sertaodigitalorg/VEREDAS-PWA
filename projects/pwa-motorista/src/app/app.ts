import { CommonModule } from '@angular/common';
import { Component, ElementRef, OnDestroy, OnInit, QueryList, ViewChildren, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { getHubAppUrl, ResolvedRoleContext, resolveRoleContext } from 'pwa-shell';
import {
  DriverAuthService,
  type ChecklistPhotoFiles,
  type ChecklistPhotoKey,
  type DriverIdentity,
  type DriverOpenChecklist,
  type DriverVehicle,
  type DriverVehicleOption,
} from './driver-auth.service';

type ChecklistPhotoState = Record<ChecklistPhotoKey, File | null>;

const EMPTY_CHECKLIST_PHOTOS: ChecklistPhotoState = {
  trunk: null,
  hood: null,
  rightSide: null,
  leftSide: null,
  front: null,
  odometer: null,
};

@Component({
  selector: 'app-root',
  imports: [CommonModule, FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnDestroy, OnInit {
  @ViewChildren('checklistPhotoInput')
  private checklistPhotoInputs?: QueryList<ElementRef<HTMLInputElement>>;

  protected readonly title = 'PWA Motorista';
  protected readonly hubUrl = getHubAppUrl();
  protected readonly driver = signal<DriverIdentity | null>(null);
  protected readonly vehicles = signal<DriverVehicleOption[]>([]);
  protected readonly selectedVehicle = signal<DriverVehicle | null>(null);
  protected readonly openChecklist = signal<DriverOpenChecklist | null>(null);
  protected readonly context = signal<ResolvedRoleContext | null>(null);
  protected readonly loading = signal(true);
  protected readonly vehiclesLoading = signal(false);
  protected readonly checklistLoading = signal(false);
  protected readonly checklistReady = signal(false);
  protected readonly checklistSubmitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly presenceError = signal<string | null>(null);
  protected readonly vehiclesError = signal<string | null>(null);
  protected readonly checklistError = signal<string | null>(null);
  protected readonly checklistStatus = signal<string | null>(null);
  protected readonly contextError = signal<string | null>(null);
  protected readonly checklistPhotos = signal<ChecklistPhotoState>({ ...EMPTY_CHECKLIST_PHOTOS });
  protected readonly checklistPhotoFields: ReadonlyArray<{ key: ChecklistPhotoKey; label: string }> = [
    { key: 'trunk', label: 'Porta-malas' },
    { key: 'hood', label: 'Capô' },
    { key: 'rightSide', label: 'Lateral direita' },
    { key: 'leftSide', label: 'Lateral esquerda' },
    { key: 'front', label: 'Frente do veículo' },
    { key: 'odometer', label: 'Painel e odômetro' },
  ];
  protected identifier = '';
  protected password = '';
  protected selectedVehicleId: number | null = null;
  protected odometerKm: number | null = null;
  private presenceHeartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private presenceHeartbeatRunning = false;

  constructor(private readonly auth: DriverAuthService) {}

  async ngOnInit(): Promise<void> {
    try {
      const driver = await this.auth.restoreSession();
      if (driver) {
        this.driver.set(driver);
        this.startPresenceHeartbeat();
        await this.loadVehicles();
        await this.restoreCurrentVehicle(driver);
      }
    } catch (error) {
      this.error.set(this.errorMessage(error, 'Nao foi possivel validar a sessao.'));
    } finally {
      this.loading.set(false);
    }
  }

  ngOnDestroy(): void {
    this.stopPresenceHeartbeat();
  }

  protected async login(): Promise<void> {
    this.error.set(null);
    this.loading.set(true);

    try {
      const driver = await this.auth.login(this.identifier, this.password);
      this.driver.set(driver);
      this.startPresenceHeartbeat();
      this.password = '';
      await this.loadVehicles();
      await this.restoreCurrentVehicle(driver);
    } catch (error) {
      this.error.set(
        this.errorMessage(
          error,
          'Nao foi possivel conectar ao Core. Confira a conexao e tente novamente.',
        ),
      );
    } finally {
      this.loading.set(false);
    }
  }

  protected async logout(): Promise<void> {
    this.stopPresenceHeartbeat();
    this.loading.set(true);
    this.error.set(null);

    try {
      await this.auth.logout();
    } catch (error) {
      this.error.set(this.errorMessage(error, 'Nao foi possivel encerrar a sessao no Core.'));
    } finally {
      this.driver.set(null);
      this.presenceError.set(null);
      this.vehicles.set([]);
      this.selectedVehicle.set(null);
      this.selectedVehicleId = null;
      this.openChecklist.set(null);
      this.checklistReady.set(false);
      this.checklistPhotos.set({ ...EMPTY_CHECKLIST_PHOTOS });
      this.resetPhotoInputs();
      this.odometerKm = null;
      this.context.set(null);
      this.loading.set(false);
    }
  }

  protected async loadVehicles(): Promise<void> {
    this.vehiclesLoading.set(true);
    this.vehiclesError.set(null);

    try {
      this.vehicles.set(await this.auth.loadVehicles());
    } catch (error) {
      this.vehicles.set([]);
      this.vehiclesError.set(
        this.errorMessage(error, 'Nao foi possivel carregar os veiculos. Tente novamente.'),
      );
    } finally {
      this.vehiclesLoading.set(false);
    }
  }

  protected async confirmVehicle(): Promise<void> {
    const vehicle = this.vehicles().find((item) => item.id === this.selectedVehicleId);
    if (!vehicle) {
      this.vehiclesError.set('Selecione um veiculo para continuar.');
      return;
    }
    if (!vehicle.available) {
      this.vehiclesError.set('Este veiculo esta indisponivel. Atualize a lista e escolha outro.');
      this.selectedVehicleId = null;
      return;
    }

    this.vehiclesError.set(null);
    try {
      await this.auth.assignVehicle(vehicle.id);
      this.selectedVehicle.set(vehicle);
      this.checklistStatus.set(null);
    } catch (error) {
      const message = this.errorMessage(error, 'Nao foi possivel registrar o veiculo utilizado.');
      this.selectedVehicleId = null;
      await this.loadVehicles();
      const refreshError = this.vehiclesError();
      this.vehiclesError.set(refreshError ? `${message} ${refreshError}` : message);
      return;
    }
    await this.loadCurrentChecklist();
    await this.loadContext();
  }

  protected async changeVehicle(): Promise<void> {
    if (this.openChecklist()) {
      this.vehiclesError.set('Conclua o checklist de retorno antes de trocar o veiculo.');
      return;
    }

    try {
      await this.auth.assignVehicle(null);
    } catch (error) {
      this.vehiclesError.set(this.errorMessage(error, 'Nao foi possivel liberar o veiculo utilizado.'));
      return;
    }
    this.selectedVehicle.set(null);
    this.selectedVehicleId = null;
    this.checklistReady.set(false);
    this.checklistPhotos.set({ ...EMPTY_CHECKLIST_PHOTOS });
    this.resetPhotoInputs();
    this.odometerKm = null;
    this.context.set(null);
    this.contextError.set(null);
    await this.loadVehicles();
  }

  protected vehicleAvailabilityLabel(vehicle: DriverVehicleOption): string {
    if (!vehicle.active) {
      return 'Inativo';
    }
    if ('Ativo' !== vehicle.operationalStatus) {
      return vehicle.operationalStatus;
    }

    return vehicle.available ? 'Disponível' : 'Em uso';
  }

  protected onChecklistPhotoSelected(key: ChecklistPhotoKey, event: Event): void {
    const input = event.currentTarget;
    if (!(input instanceof HTMLInputElement)) {
      this.checklistError.set('Nao foi possivel ler o arquivo selecionado.');
      return;
    }

    const file = input.files?.item(0);
    if (!file) {
      return;
    }
    if (!file.type.startsWith('image/')) {
      this.checklistError.set('Selecione um arquivo de imagem.');
      input.value = '';
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      this.checklistError.set('Cada foto deve ter no maximo 8 MB.');
      input.value = '';
      return;
    }

    this.checklistPhotos.update((photos) => ({ ...photos, [key]: file }));
    this.checklistError.set(null);
  }

  protected canSubmitChecklist(): boolean {
    const odometerKm = this.odometerKm;
    const photos = this.checklistPhotos();

    return (
      Number.isInteger(odometerKm) &&
      odometerKm !== null &&
      odometerKm >= 0 &&
      odometerKm <= 9_999_999 &&
      this.checklistPhotoFields.every((photo) => null !== photos[photo.key]) &&
      !this.checklistSubmitting()
    );
  }

  protected async submitChecklist(): Promise<void> {
    const photos = this.selectedChecklistPhotos();
    if (null === photos || !this.canSubmitChecklist() || null === this.odometerKm) {
      this.checklistError.set('Informe os km e selecione as seis fotos obrigatorias.');
      return;
    }

    this.checklistSubmitting.set(true);
    this.checklistError.set(null);
    this.checklistStatus.set(null);

    try {
      if (this.openChecklist()) {
        await this.auth.submitReturnChecklist(this.odometerKm, photos);
        this.openChecklist.set(null);
        this.selectedVehicle.set(null);
        this.selectedVehicleId = null;
        this.checklistReady.set(false);
        this.context.set(null);
        this.checklistStatus.set('Checklist de retorno registrado. O veiculo esta disponivel para outro motorista; escolha um veiculo para o proximo uso.');
        await this.loadVehicles();
      } else {
        const checklist = await this.auth.createDepartureChecklist(this.odometerKm, photos);
        this.openChecklist.set(checklist);
        this.checklistStatus.set('Checklist de saida registrado. Lembre-se de concluir o checklist ao retornar.');
      }

      this.odometerKm = null;
      this.checklistPhotos.set({ ...EMPTY_CHECKLIST_PHOTOS });
      this.resetPhotoInputs();
    } catch (error) {
      this.checklistError.set(this.errorMessage(error, 'Nao foi possivel enviar o checklist.'));
    } finally {
      this.checklistSubmitting.set(false);
    }
  }

  protected async retryLoadChecklist(): Promise<void> {
    await this.loadCurrentChecklist();
  }

  private async restoreCurrentVehicle(driver: DriverIdentity): Promise<void> {
    if (!driver.currentVehicle) {
      return;
    }

    const vehicle = this.vehicles().find((item) => item.id === driver.currentVehicle?.id)
      ?? driver.currentVehicle;
    this.selectedVehicleId = vehicle.id;
    this.selectedVehicle.set(vehicle);
    await this.loadCurrentChecklist();
    await this.loadContext();
  }

  private async loadCurrentChecklist(): Promise<void> {
    this.checklistLoading.set(true);
    this.checklistReady.set(false);
    this.checklistError.set(null);

    try {
      const checklist = await this.auth.loadCurrentChecklist();
      const selectedVehicle = this.selectedVehicle();
      if (checklist && selectedVehicle && checklist.vehicleId !== selectedVehicle.id) {
        this.openChecklist.set(checklist);
        this.checklistError.set('O checklist em aberto pertence a outro veiculo. Procure a administracao.');
        return;
      }

      this.openChecklist.set(checklist);
      this.checklistReady.set(true);
    } catch (error) {
      this.openChecklist.set(null);
      this.checklistError.set(this.errorMessage(error, 'Nao foi possivel carregar o checklist em andamento.'));
    } finally {
      this.checklistLoading.set(false);
    }
  }

  private selectedChecklistPhotos(): ChecklistPhotoFiles | null {
    const photos = this.checklistPhotos();
    if (
      !photos.trunk ||
      !photos.hood ||
      !photos.rightSide ||
      !photos.leftSide ||
      !photos.front ||
      !photos.odometer
    ) {
      return null;
    }

    return {
      trunk: photos.trunk,
      hood: photos.hood,
      rightSide: photos.rightSide,
      leftSide: photos.leftSide,
      front: photos.front,
      odometer: photos.odometer,
    };
  }

  private resetPhotoInputs(): void {
    this.checklistPhotoInputs?.forEach((input) => {
      input.nativeElement.value = '';
    });
  }

  private async loadContext(): Promise<void> {
    this.contextError.set(null);
    try {
      this.context.set(await resolveRoleContext('motorista'));
    } catch {
      this.contextError.set('Login realizado, mas nao foi possivel carregar o contexto operacional.');
    }
  }

  private startPresenceHeartbeat(): void {
    this.stopPresenceHeartbeat();
    this.presenceError.set(null);
    this.presenceHeartbeatTimer = setInterval(() => {
      if (!this.driver() || this.presenceHeartbeatRunning) {
        return;
      }

      this.presenceHeartbeatRunning = true;
      this.auth.restoreSession()
        .then(async (driver) => {
          if (!driver) {
            await this.logout();
            this.error.set('Sua sessao expirou. Entre novamente.');
            return;
          }

          this.presenceError.set(null);
        })
        .catch((error: unknown) => {
          this.presenceError.set(
            this.errorMessage(error, 'Nao foi possivel atualizar sua presenca online.'),
          );
        })
        .finally(() => {
          this.presenceHeartbeatRunning = false;
        });
    }, 30_000);
  }

  private stopPresenceHeartbeat(): void {
    if (null !== this.presenceHeartbeatTimer) {
      clearInterval(this.presenceHeartbeatTimer);
      this.presenceHeartbeatTimer = null;
    }
  }

  private errorMessage(error: unknown, fallback: string): string {
    if (error instanceof TypeError) {
      return fallback;
    }

    return error instanceof Error ? error.message : fallback;
  }
}