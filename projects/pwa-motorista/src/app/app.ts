import { CommonModule } from '@angular/common';
import { Component, ElementRef, OnDestroy, OnInit, QueryList, ViewChildren, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { getHubAppUrl, ResolvedRoleContext, resolveRoleContext } from 'pwa-shell';
import {
  DRIVER_LOGIN_LOGO_URL,
  DriverAuthService,
  type ChecklistPhotoMetadata,
  type ChecklistPhotoFiles,
  type ChecklistPhotoKey,
  type DriverIdentity,
  type DriverOpenChecklist,
  type DriverVehicle,
  type DriverVehicleOption,
} from './driver-auth.service';

type ChecklistPhotoState = Record<
  ChecklistPhotoKey,
  { file: File; metadata: ChecklistPhotoMetadata | null } | null
>;

const EMPTY_CHECKLIST_PHOTOS: ChecklistPhotoState = {
  selfie: null,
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
  protected readonly loginLogoUrl = signal(DRIVER_LOGIN_LOGO_URL);
  protected readonly hubUrl = getHubAppUrl();
  protected readonly driver = signal<DriverIdentity | null>(null);
  protected readonly profilePhotoUrl = signal<string | null>(null);
  protected readonly vehicles = signal<DriverVehicleOption[]>([]);
  protected readonly selectedVehicle = signal<DriverVehicle | null>(null);
  protected readonly openChecklist = signal<DriverOpenChecklist | null>(null);
  protected readonly gpsSharing = signal(false);
  protected readonly gpsStopping = signal(false);
  protected readonly gpsReminderOn = signal(false);
  protected readonly gpsStatus = signal('');
  private gpsWatch: number | null = null;
  private gpsSampleTimer: ReturnType<typeof setInterval> | null = null;
  private gpsReminderTimer: ReturnType<typeof setInterval> | null = null;
  private gpsAudio: AudioContext | null = null;
  private gpsUpdate: Promise<void> | null = null;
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
  protected readonly selectedPhotoCount = computed(
    () => this.checklistPhotoFields().filter(({ key }) => this.checklistPhotos()[key] !== null).length,
  );
  private readonly vehiclePhotoFields: ReadonlyArray<{ key: ChecklistPhotoKey; label: string }> = [
    { key: 'front', label: 'Frente do veículo' },
    { key: 'hood', label: 'Capô' },
    { key: 'rightSide', label: 'Lateral direita' },
    { key: 'trunk', label: 'Porta-malas' },
    { key: 'leftSide', label: 'Lateral esquerda' },
    { key: 'odometer', label: 'Painel e odômetro' },
  ];
  protected readonly checklistPhotoFields = computed((): typeof this.vehiclePhotoFields =>
    this.openChecklist() ? this.vehiclePhotoFields : [
      { key: 'selfie', label: 'Selfie do motorista' },
      ...this.vehiclePhotoFields,
    ],
  );
  protected identifier = '';
  protected password = '';
  protected selectedVehicleId: number | null = null;
  protected odometerKm: number | null = null;
  private presenceHeartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private presenceHeartbeatRunning = false;
  private profilePhotoRequest = 0;

  constructor(private readonly auth: DriverAuthService) {}

  async ngOnInit(): Promise<void> {
    try {
      const driver = await this.auth.restoreSession();
      if (driver) {
        this.driver.set(driver);
        void this.loadProfilePhoto();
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
    this.clearGpsWatch();
    this.silenceGpsReminder();
    this.stopPresenceHeartbeat();
    this.clearProfilePhoto();
  }

  protected async login(): Promise<void> {
    this.error.set(null);
    this.loading.set(true);

    try {
      const driver = await this.auth.login(this.identifier, this.password);
      this.driver.set(driver);
      void this.loadProfilePhoto();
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
    await this.stopGps();
    this.silenceGpsReminder();
    this.stopPresenceHeartbeat();
    this.loading.set(true);
    this.error.set(null);

    try {
      await this.auth.logout();
    } catch (error) {
      this.error.set(this.errorMessage(error, 'Nao foi possivel encerrar a sessao no Core.'));
    } finally {
      this.driver.set(null);
      this.clearProfilePhoto();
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

  private async loadProfilePhoto(): Promise<void> {
    const request = ++this.profilePhotoRequest;
    try {
      const photo = await this.auth.loadProfilePhoto();
      if (this.profilePhotoRequest === request && photo) {
        this.profilePhotoUrl.set(URL.createObjectURL(photo));
      }
    } catch {
      // The profile remains usable when its image cannot be loaded.
    }
  }

  private clearProfilePhoto(): void {
    ++this.profilePhotoRequest;
    const url = this.profilePhotoUrl();
    if (url) {
      URL.revokeObjectURL(url);
      this.profilePhotoUrl.set(null);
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

  protected async onChecklistPhotoSelected(key: ChecklistPhotoKey, event: Event): Promise<void> {
    const input = event.currentTarget;
    if (!(input instanceof HTMLInputElement)) {
      this.checklistError.set('Nao foi possivel ler o arquivo selecionado.');
      return;
    }

    const file = input.files?.item(0);
    this.checklistPhotos.update((photos) => ({ ...photos, [key]: null }));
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

    const capturedAt = new Date().toISOString();
    const pending = { file, metadata: null };
    this.checklistPhotos.update((photos) => ({ ...photos, [key]: pending }));
    this.checklistError.set(null);

    const location = await this.readPhotoLocation();
    this.checklistPhotos.update((photos) =>
      photos[key] === pending ? { ...photos, [key]: { file, metadata: { capturedAt, location } } } : photos,
    );
  }

  private readPhotoLocation(): Promise<ChecklistPhotoMetadata['location']> {
    if (!window.isSecureContext || !navigator.geolocation) {
      return Promise.resolve(null);
    }

    return new Promise((resolve) => {
      const timeout = window.setTimeout(() => resolve(null), 10_000);
      const finish = (location: ChecklistPhotoMetadata['location']): void => {
        window.clearTimeout(timeout);
        resolve(location);
      };

      navigator.geolocation.getCurrentPosition(
        ({ coords }) => finish({
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracyMeters: coords.accuracy,
        }),
        () => finish(null),
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 },
      );
    });
  }

  protected canSubmitChecklist(): boolean {
    const odometerKm = this.odometerKm;
    const photos = this.checklistPhotos();

    return (
      Number.isInteger(odometerKm) &&
      odometerKm !== null &&
      odometerKm >= 0 &&
      odometerKm <= 9_999_999 &&
      this.checklistPhotoFields().every(({ key }) => !!photos[key]?.metadata) &&
      !this.checklistSubmitting()
    );
  }

  protected async submitChecklist(): Promise<void> {
    const photos = this.selectedChecklistPhotos();
    if (null === photos || !this.canSubmitChecklist() || null === this.odometerKm) {
      this.checklistError.set('Informe os km e adicione todas as fotos obrigatórias.');
      return;
    }

    this.checklistSubmitting.set(true);
    this.checklistError.set(null);
    this.checklistStatus.set(null);

    try {
      if (this.openChecklist()) {
        await this.auth.submitReturnChecklist(this.odometerKm, photos);
        this.clearGpsWatch();
        this.silenceGpsReminder();
        sessionStorage.removeItem('veredas-driver-gps-checklist');
        this.gpsStatus.set('');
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
        this.startGps();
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

  protected startGps(): void {
    const checklist = this.openChecklist();
    if (!checklist || this.gpsWatch !== null || this.gpsStopping()) return;
    if (!window.isSecureContext || !navigator.geolocation) {
      this.gpsStatus.set('Abra o aplicativo por HTTPS para compartilhar a localização.');
      return;
    }
    this.silenceGpsReminder();
    this.gpsSharing.set(true);
    sessionStorage.setItem('veredas-driver-gps-checklist', String(checklist.id));
    this.gpsStatus.set('Aguardando a localização do celular…');
    const startedAt = Date.now();
    let lastAttempt = 0;
    let lastSentPositionAt = 0;
    let lastPrecisePositionAt = 0;
    const onPosition = ({ coords, timestamp }: GeolocationPosition) => {
      const now = Date.now();
      if (!this.gpsSharing() || this.openChecklist()?.id !== checklist.id || this.gpsUpdate || now - lastAttempt < 15000) return;
      if (!Number.isFinite(timestamp) || now - timestamp > 15000 || timestamp <= lastSentPositionAt) return;
      const approximate = coords.accuracy > 50;
      if (approximate && now - Math.max(startedAt, lastPrecisePositionAt) < 20000) {
        this.gpsStatus.set('Buscando uma localização mais precisa…');
        return;
      }
      lastAttempt = now;
      this.gpsUpdate = this.auth.updateChecklistLocation(checklist.id, coords)
        .then(() => {
          lastSentPositionAt = timestamp;
          if (!approximate) lastPrecisePositionAt = now;
          if (this.gpsSharing()) this.gpsStatus.set(approximate
            ? 'Localização aproximada. Confira se o celular permite localização precisa.'
            : 'Localização compartilhada com o supervisor.');
        })
        .catch(() => { if (this.gpsSharing()) this.gpsStatus.set('GPS sem atualização. Confira sua conexão.'); })
        .finally(() => { this.gpsUpdate = null; });
    };
    const onError = (error: GeolocationPositionError) => {
      if (error.code === error.PERMISSION_DENIED) {
        this.clearGpsWatch();
        sessionStorage.removeItem('veredas-driver-gps-checklist');
        this.gpsStatus.set('O celular não autorizou o acesso à localização.');
        return;
      }
      this.gpsStatus.set('A localização ainda não está disponível.');
    };
    const options = { enableHighAccuracy: true, maximumAge: 0, timeout: 25000 };
    this.gpsWatch = navigator.geolocation.watchPosition(onPosition, onError, options);
    this.gpsSampleTimer = setInterval(() => {
      if (!document.hidden) navigator.geolocation.getCurrentPosition(onPosition, onError, options);
    }, 25000);
  }

  protected async pauseGps(): Promise<void> {
    try {
      this.startGpsReminder();
    } finally {
      await this.stopGps();
    }
  }

  protected silenceGpsReminder(): void {
    if (this.gpsReminderTimer !== null) {
      clearInterval(this.gpsReminderTimer);
      this.gpsReminderTimer = null;
    }
    if (this.gpsAudio) {
      void this.gpsAudio.close().catch(() => undefined);
      this.gpsAudio = null;
    }
    this.gpsReminderOn.set(false);
  }

  private startGpsReminder(): void {
    if (this.gpsReminderTimer !== null || typeof AudioContext === 'undefined') return;
    const audio = new AudioContext();
    this.gpsAudio = audio;
    const beep = () => {
      if (document.hidden || audio.state !== 'running' || !this.openChecklist() || this.gpsSharing()) return;
      const oscillator = audio.createOscillator();
      const volume = audio.createGain();
      oscillator.frequency.value = 720;
      volume.gain.value = 0.12;
      oscillator.connect(volume).connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + 0.2);
    };
    void audio.resume().then(beep).catch(() => this.silenceGpsReminder());
    this.gpsReminderTimer = setInterval(beep, 30000);
    this.gpsReminderOn.set(true);
  }

  protected async stopGps(): Promise<void> {
    sessionStorage.removeItem('veredas-driver-gps-checklist');
    if (this.gpsWatch === null) return;
    const checklist = this.openChecklist();
    this.clearGpsWatch();
    if (!checklist) return;
    this.gpsStopping.set(true);
    this.gpsStatus.set('Encerrando compartilhamento…');
    await this.gpsUpdate;
    try {
      await this.auth.updateChecklistLocation(checklist.id, null);
      this.gpsStatus.set('Compartilhamento encerrado.');
    } catch {
      this.gpsStatus.set('Envio encerrado neste celular. A última posição pode continuar visível até a devolução.');
    } finally {
      this.gpsStopping.set(false);
    }
  }

  private clearGpsWatch(): void {
    if (this.gpsSampleTimer !== null) {
      clearInterval(this.gpsSampleTimer);
      this.gpsSampleTimer = null;
    }
    if (this.gpsWatch !== null) {
      navigator.geolocation.clearWatch(this.gpsWatch);
      this.gpsWatch = null;
    }
    this.gpsSharing.set(false);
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
      if (checklist && sessionStorage.getItem('veredas-driver-gps-checklist') === String(checklist.id)) {
        this.startGps();
      }
    } catch (error) {
      this.openChecklist.set(null);
      this.checklistError.set(this.errorMessage(error, 'Nao foi possivel carregar o checklist em andamento.'));
    } finally {
      this.checklistLoading.set(false);
    }
  }

  private selectedChecklistPhotos(): ChecklistPhotoFiles | null {
    const photos = this.checklistPhotos();
    const selected = {} as ChecklistPhotoFiles;
    for (const { key } of this.checklistPhotoFields()) {
      const photo = photos[key];
      if (!photo?.metadata) {
        return null;
      }

      selected[key] = { file: photo.file, metadata: photo.metadata };
    }

    return selected;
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
