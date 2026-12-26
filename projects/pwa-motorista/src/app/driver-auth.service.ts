import { Injectable } from '@angular/core';
import { getCoreAppUrl } from 'pwa-shell';

const CORE_URL = getCoreAppUrl();
const DRIVER_API_URL = `${CORE_URL}/api/v1/driver`;
export const DRIVER_LOGIN_LOGO_URL = `${CORE_URL}/pt_BR/driver-login/logo`;
const DRIVER_AUTH_URL = `${DRIVER_API_URL}/auth`;
const TOKEN_STORAGE_KEY = 'veredas-motorista-token';
const DEVICE_MODE_STORAGE_KEY = 'veredas-motorista-device-mode';
const DEDICATED_PLATE_STORAGE_KEY = 'veredas-motorista-dedicated-plate';

export type DriverDeviceMode = 'individual' | 'dedicated';

export interface DedicatedDeviceConfig {
  mode: DriverDeviceMode;
  boundVehiclePlate: string | null;
}

export function normalizeVehiclePlate(plate: string | null | undefined): string | null {
  if (!plate) {
    return null;
  }
  const clean = plate.trim().replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return clean.length > 0 ? clean : null;
}

export type ChecklistPhotoKey = 'trunk' | 'hood' | 'rightSide' | 'leftSide' | 'front' | 'odometer' | 'selfie';

export interface ChecklistPhotoMetadata {
  capturedAt: string;
  location: { latitude: number; longitude: number; accuracyMeters: number } | null;
}

export interface ChecklistPhoto {
  file: File;
  metadata: ChecklistPhotoMetadata;
}

export type ChecklistPhotoFiles = Partial<Record<ChecklistPhotoKey, ChecklistPhoto>>;

export interface DriverIdentity {
  id: number;
  fullName: string;
  username: string;
  currentVehicle: DriverVehicle | null;
}

export interface DriverVehicle {
  id: number;
  plate: string;
  prefix: string | null;
  model: string;
  capacity: number;
  accessible: boolean;
}

export interface DriverVehicleOption extends DriverVehicle {
  active: boolean;
  operationalStatus: string;
  available: boolean;
}

export interface DriverOpenChecklist {
  id: number;
  vehicleId: number;
  vehiclePlate: string;
  departureOdometerKm: number;
  departureAt: string;
}

interface LoginResponse {
  accessToken?: unknown;
  expiresAt?: unknown;
  driver?: unknown;
  message?: unknown;
}

interface VehicleListResponse {
  vehicles?: unknown;
  message?: unknown;
}

interface VehicleAssignmentResponse {
  vehicle?: unknown;
  message?: unknown;
}

interface ChecklistResponse {
  checklist?: unknown;
  message?: unknown;
}

@Injectable({ providedIn: 'root' })
export class DriverAuthService {
  async loadProfilePhoto(): Promise<Blob | null> {
    const response = await fetch(`${DRIVER_AUTH_URL}/profile-photo`, {
      headers: { Authorization: `Bearer ${this.getToken()}` },
    });
    return response.ok ? response.blob() : null;
  }

  async login(identifier: string, password: string): Promise<DriverIdentity> {
    const response = await fetch(`${DRIVER_AUTH_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
    const payload = (await response.json()) as LoginResponse;

    if (!response.ok) {
      throw new Error(
        typeof payload.message === 'string' ? payload.message : 'Nao foi possivel autenticar.',
      );
    }

    if (
      typeof payload.accessToken !== 'string' ||
      typeof payload.expiresAt !== 'string' ||
      !this.isDriverIdentity(payload.driver)
    ) {
      throw new Error('A resposta de autenticacao do Core esta incompleta.');
    }

    this.storeToken(payload.accessToken);
    return payload.driver;
  }

  getDeviceConfig(search: string = window.location.search): DedicatedDeviceConfig {
    const params = new URLSearchParams(search);
    const queryMode = params.get('mode');
    const queryPlate = normalizeVehiclePlate(params.get('plate'));

    if (queryMode === 'dedicated') {
      return this.configureDeviceMode('dedicated', queryPlate ?? normalizeVehiclePlate(localStorage.getItem(DEDICATED_PLATE_STORAGE_KEY)));
    }
    if (queryMode === 'individual') {
      return this.configureDeviceMode('individual', null);
    }

    const storedMode: DriverDeviceMode =
      localStorage.getItem(DEVICE_MODE_STORAGE_KEY) === 'dedicated' ? 'dedicated' : 'individual';
    const boundVehiclePlate =
      storedMode === 'dedicated' ? normalizeVehiclePlate(localStorage.getItem(DEDICATED_PLATE_STORAGE_KEY)) : null;

    return { mode: storedMode, boundVehiclePlate };
  }

  configureDeviceMode(mode: DriverDeviceMode, boundVehiclePlate?: string | null): DedicatedDeviceConfig {
    const normalizedPlate = mode === 'dedicated' ? normalizeVehiclePlate(boundVehiclePlate) : null;
    localStorage.setItem(DEVICE_MODE_STORAGE_KEY, mode);
    if (normalizedPlate) {
      localStorage.setItem(DEDICATED_PLATE_STORAGE_KEY, normalizedPlate);
    } else {
      localStorage.removeItem(DEDICATED_PLATE_STORAGE_KEY);
    }

    if (mode === 'dedicated') {
      // Dedicated vehicle devices must never keep persistent driver sessions in localStorage
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }

    return { mode, boundVehiclePlate: normalizedPlate };
  }

  resolveBoundVehicle(
    vehicles: DriverVehicleOption[],
    boundVehiclePlate: string | null,
  ): DriverVehicleOption | null {
    const target = normalizeVehiclePlate(boundVehiclePlate);
    if (!target) {
      return null;
    }

    return vehicles.find((vehicle) => normalizeVehiclePlate(vehicle.plate) === target) ?? null;
  }

  async restoreSession(): Promise<DriverIdentity | null> {
    const token = this.readStoredToken();
    if (!token) {
      return null;
    }

    const response = await fetch(`${DRIVER_AUTH_URL}/session`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (response.status === 401) {
      this.clearStoredToken();
      return null;
    }

    const payload = (await response.json()) as LoginResponse;
    if (!response.ok) {
      throw new Error(
        typeof payload.message === 'string' ? payload.message : 'Nao foi possivel validar a sessao.',
      );
    }

    if (!this.isDriverIdentity(payload.driver)) {
      throw new Error('A resposta da sessao do Core esta incompleta.');
    }

    return payload.driver;
  }

  async loadVehicles(): Promise<DriverVehicleOption[]> {
    const token = this.getToken();

    const response = await fetch(`${DRIVER_AUTH_URL}/vehicles`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const payload = (await response.json()) as VehicleListResponse;

    if (!response.ok) {
      throw new Error(
        typeof payload.message === 'string' ? payload.message : 'Nao foi possivel carregar os veiculos.',
      );
    }

    if (
      !Array.isArray(payload.vehicles) ||
      !payload.vehicles.every((vehicle) => this.isDriverVehicleOption(vehicle))
    ) {
      throw new Error('A resposta de veiculos do Core esta incompleta.');
    }

    return payload.vehicles;
  }

  async assignVehicle(vehicleId: number | null): Promise<DriverVehicle | null> {
    const token = this.getToken();

    const response = await fetch(`${DRIVER_AUTH_URL}/vehicle`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ vehicleId }),
    });
    const payload = (await response.json()) as VehicleAssignmentResponse;

    if (!response.ok) {
      throw new Error(
        typeof payload.message === 'string'
          ? payload.message
          : 'Nao foi possivel registrar o veiculo utilizado.',
      );
    }

    if (!this.isDriverVehicle(payload.vehicle)) {
      if (null === payload.vehicle) {
        return null;
      }
      throw new Error('A resposta de associacao do veiculo esta incompleta.');
    }

    return payload.vehicle;
  }

  async updateChecklistLocation(id: number, coordinates: GeolocationCoordinates | null): Promise<void> {
    const response = await fetch(`${DRIVER_API_URL}/checklists/${id}/location`, {
      method: coordinates ? 'PUT' : 'DELETE',
      signal: AbortSignal.timeout(10000),
      headers: { Authorization: `Bearer ${this.getToken()}`, 'Content-Type': 'application/json' },
      body: coordinates ? JSON.stringify({
        latitude: coordinates.latitude, longitude: coordinates.longitude, accuracy: coordinates.accuracy,
        heading: coordinates.heading,
      }) : undefined,
    });
    if (!response.ok) {
      throw new Error('Não foi possível atualizar o compartilhamento do GPS.');
    }
  }

  async loadCurrentChecklist(): Promise<DriverOpenChecklist | null> {
    const response = await fetch(`${DRIVER_API_URL}/checklists/current`, {
      headers: { Authorization: `Bearer ${this.getToken()}` },
    });
    const payload = (await response.json()) as ChecklistResponse;

    if (!response.ok) {
      throw new Error(
        typeof payload.message === 'string'
          ? payload.message
          : 'Nao foi possivel carregar o checklist em andamento.',
      );
    }

    if (null === payload.checklist) {
      return null;
    }
    if (!this.isOpenChecklist(payload.checklist)) {
      throw new Error('A resposta do checklist em andamento esta incompleta.');
    }

    return payload.checklist;
  }

  async createDepartureChecklist(
    odometerKm: number,
    photos: ChecklistPhotoFiles,
  ): Promise<DriverOpenChecklist> {
    const payload = await this.submitChecklist('departure', odometerKm, photos);
    if (!this.isOpenChecklist(payload.checklist)) {
      throw new Error('A resposta do checklist de saida esta incompleta.');
    }

    return payload.checklist;
  }

  async submitReturnChecklist(odometerKm: number, photos: ChecklistPhotoFiles): Promise<void> {
    await this.submitChecklist('return', odometerKm, photos);
  }

  async logout(): Promise<void> {
    const token = this.readStoredToken();
    if (!token) {
      this.clearStoredToken();
      return;
    }

    try {
      const response = await fetch(`${DRIVER_AUTH_URL}/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        throw new Error('Nao foi possivel encerrar a sessao no Core.');
      }
    } finally {
      this.clearStoredToken();
    }
  }

  private async submitChecklist(
    stage: 'departure' | 'return',
    odometerKm: number,
    photos: ChecklistPhotoFiles,
  ): Promise<ChecklistResponse> {
    const formData = new FormData();
    formData.append('odometerKm', String(odometerKm));
    const photoMetadata: Partial<Record<ChecklistPhotoKey, ChecklistPhotoMetadata>> = {};
    for (const [key, { file, metadata }] of Object.entries(photos) as [ChecklistPhotoKey, ChecklistPhoto][]) {
      formData.append(key, file, file.name);
      photoMetadata[key] = metadata;
    }
    formData.append('photoMetadata', JSON.stringify(photoMetadata));

    const response = await fetch(`${DRIVER_API_URL}/checklists/${stage}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.getToken()}` },
      body: formData,
    });
    const payload = (await response.json()) as ChecklistResponse;

    if (!response.ok) {
      throw new Error(
        typeof payload.message === 'string' ? payload.message : 'Nao foi possivel enviar o checklist.',
      );
    }

    return payload;
  }

  private getToken(): string {
    const token = this.readStoredToken();
    if (!token) {
      throw new Error('Sessao do motorista nao encontrada. Entre novamente.');
    }

    return token;
  }

  private storeToken(token: string): void {
    this.clearStoredToken();
    if (localStorage.getItem(DEVICE_MODE_STORAGE_KEY) === 'dedicated') {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
      return;
    }
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  }

  private readStoredToken(): string | null {
    if (localStorage.getItem(DEVICE_MODE_STORAGE_KEY) === 'dedicated') {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      return sessionStorage.getItem(TOKEN_STORAGE_KEY);
    }

    const persistent = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (persistent) {
      return persistent;
    }

    const legacy = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (legacy) {
      localStorage.setItem(TOKEN_STORAGE_KEY, legacy);
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      return legacy;
    }

    return null;
  }

  private clearStoredToken(): void {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  }

  private isDriverIdentity(value: unknown): value is DriverIdentity {
    if (typeof value !== 'object' || null === value) {
      return false;
    }

    const driver = value as Record<string, unknown>;

    return (
      typeof driver['id'] === 'number' &&
      typeof driver['fullName'] === 'string' &&
      typeof driver['username'] === 'string' &&
      (null === driver['currentVehicle'] || this.isDriverVehicle(driver['currentVehicle']))
    );
  }

  private isOpenChecklist(value: unknown): value is DriverOpenChecklist {
    if (typeof value !== 'object' || null === value) {
      return false;
    }

    const checklist = value as Record<string, unknown>;

    return (
      typeof checklist['id'] === 'number' &&
      typeof checklist['vehicleId'] === 'number' &&
      typeof checklist['vehiclePlate'] === 'string' &&
      typeof checklist['departureOdometerKm'] === 'number' &&
      typeof checklist['departureAt'] === 'string'
    );
  }

  private isDriverVehicle(value: unknown): value is DriverVehicle {
    if (typeof value !== 'object' || null === value) {
      return false;
    }

    const vehicle = value as Record<string, unknown>;

    return (
      typeof vehicle['id'] === 'number' &&
      typeof vehicle['plate'] === 'string' &&
      (typeof vehicle['prefix'] === 'string' || null === vehicle['prefix']) &&
      typeof vehicle['model'] === 'string' &&
      typeof vehicle['capacity'] === 'number' &&
      typeof vehicle['accessible'] === 'boolean'
    );
  }

  private isDriverVehicleOption(value: unknown): value is DriverVehicleOption {
    if (typeof value !== 'object' || null === value) {
      return false;
    }

    const vehicle = value as Record<string, unknown>;

    return (
      this.isDriverVehicle(value) &&
      typeof vehicle['active'] === 'boolean' &&
      typeof vehicle['operationalStatus'] === 'string' &&
      typeof vehicle['available'] === 'boolean'
    );
  }
}
