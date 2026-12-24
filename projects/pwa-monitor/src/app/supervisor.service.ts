import { Injectable } from '@angular/core';

export function resolveCoreUrl(location: Pick<Location, 'hostname' | 'origin' | 'protocol'>): string {
  return location.hostname === 'localhost' || location.hostname === '127.0.0.1'
    ? `${location.protocol}//${location.hostname}:8000`
    : location.origin;
}

const CORE_URL = resolveCoreUrl(window.location);
const SUPERVISOR_API_URL = `${CORE_URL}/api/v1/supervisor`;
export const SUPERVISOR_LOGIN_LOGO_URL = `${CORE_URL}/pt_BR/supervisor-login/logo`;
export const IS_MANAGER_PORTAL = document.documentElement.dataset['portal'] === 'manager';
const LEGACY_TOKEN_STORAGE_KEYS = ['veredas-manager-token', 'veredas-supervisor-token'];

export interface SupervisorIdentity {
  isManager?: boolean;
  id: number;
  fullName: string;
  username: string;
}

export interface ManagementPerson {
  id: number;
  name: string;
  username: string;
}

export type ManagementKind = 'drivers' | 'invites' | 'supervisors';

export interface SupervisorRegistration {
  jobTitle?: string;
  fullName: string;
  cpf: string;
  phone: string;
  email: string;
  username: string;
  password: string;
}

export interface DriverRegistration {
  fullName: string;
  cpf: string;
  cnh: string;
  cnhExpiryDate: string;
  username: string;
  password: string;
  operator: string;
}

export interface SupervisorDriver {
  id: number;
  fullName: string;
  username: string;
  status: string;
  isOnline: boolean;
  gpsAlert?: 'paused' | 'stale' | null;
  latestChecklist: {
    plate: string;
    departureAt: string;
    returnedAt: string | null;
  } | null;
  currentVehicle: {
    id: number;
    plate: string;
    prefix: string | null;
    model: string;
  } | null;
}

export interface SupervisorVehicle {
  id: number;
  plate: string;
  prefix: string | null;
  model: string;
  capacity: number;
  accessible: boolean;
  operationalStatus: string;
}

export interface DriverLocation {
  latitude: number;
  longitude: number;
  accuracy: number;
  heading?: number | null;
  updatedAt: string;
  stale: boolean;
  plate: string;
}

export interface DriverChecklist {
  id: number;
  plate: string;
  model: string;
  departureAt: string;
  departureOdometerKm: number;
  returnedAt: string | null;
  returnOdometerKm: number | null;
  departurePhotos: string[];
  returnPhotos: string[];
}

export interface DriverChecklistPage {
  totalPickups: number;
  checklists: DriverChecklist[];
  nextBefore: number | null;
}

export interface VehicleRegistration {
  plate: string;
  prefix: string;
  model: string;
  capacity: number;
  accessible: boolean;
  operationalStatus: string;
  operator: string;
}

interface ApiResponse {
  accessToken?: unknown;
  expiresAt?: unknown;
  message?: unknown;
  supervisor?: unknown;
  driver?: unknown;
  vehicle?: unknown;
  drivers?: unknown;
  vehicles?: unknown;
}

@Injectable({ providedIn: 'root' })
export class SupervisorService {
  async register(input: SupervisorRegistration): Promise<string> {
    const response = await fetch(`${SUPERVISOR_API_URL}/registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const payload = (await response.json()) as ApiResponse;

    if (!response.ok) {
      throw new Error(this.message(payload, 'Nao foi possivel enviar a solicitacao.'));
    }

    return this.message(payload, 'Cadastro enviado para aprovacao da central.');
  }

  async login(identifier: string, password: string): Promise<SupervisorIdentity> {
    const response = await fetch(`${SUPERVISOR_API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
    const payload = (await response.json()) as ApiResponse;

    if (!response.ok) {
      throw new Error(this.message(payload, 'Nao foi possivel entrar.'));
    }

    if (
      typeof payload.accessToken !== 'string' ||
      typeof payload.expiresAt !== 'string' ||
      !this.isSupervisor(payload.supervisor)
    ) {
      throw new Error('A resposta de autenticacao do Core esta incompleta.');
    }

    this.storeToken(payload.accessToken);
    return payload.supervisor;
  }

  async restoreSession(): Promise<SupervisorIdentity | null> {
    const token = this.readStoredToken();
    if (!token) {
      return null;
    }

    const response = await fetch(`${SUPERVISOR_API_URL}/auth/session`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (response.status === 401) {
      this.clearStoredToken();
      return null;
    }

    const payload = (await response.json()) as ApiResponse;
    if (!response.ok) {
      throw new Error(this.message(payload, 'Nao foi possivel validar a sessao.'));
    }

    if (!this.isSupervisor(payload.supervisor)) {
      throw new Error('A resposta da sessao do Core esta incompleta.');
    }

    return payload.supervisor;
  }

  async logout(): Promise<void> {
    const token = this.readStoredToken();
    if (!token) {
      this.clearStoredToken();
      return;
    }

    try {
      const response = await fetch(`${SUPERVISOR_API_URL}/auth/logout`, {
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

  async loadDriver(id: number): Promise<DriverRegistration> {
    const response = await fetch(`${SUPERVISOR_API_URL}/drivers/${id}`, {
      headers: { Authorization: `Bearer ${this.getToken()}` },
    });
    const payload = (await response.json()) as ApiResponse;
    if (!response.ok) {
      throw new Error(this.message(payload, 'Não foi possível abrir o cadastro do motorista.'));
    }

    const fields = ['fullName', 'cpf', 'cnh', 'cnhExpiryDate', 'username', 'operator'] as const;
    const driver = payload.driver as Partial<Omit<DriverRegistration, 'password'>> | undefined;
    if (!driver || !fields.every((field) => typeof driver[field] === 'string')) {
      throw new Error('O cadastro retornado pelo Core está incompleto.');
    }

    return { ...(driver as Omit<DriverRegistration, 'password'>), password: '' };
  }

  async saveDriver(input: DriverRegistration, id: number | null, photo: File | null): Promise<string> {
    const url = `${SUPERVISOR_API_URL}/drivers`;
    const headers = new Headers({ Authorization: `Bearer ${this.getToken()}` });
    const serialized = JSON.stringify(input);
    let body: BodyInit = serialized;
    if (photo) {
      const form = new FormData();
      form.append('driver', serialized);
      form.append('profilePhoto', photo);
      body = form;
    } else {
      headers.set('Content-Type', 'application/json');
    }
    const response = await fetch(id === null ? url : `${url}/${id}`, {
      method: id === null || photo ? 'POST' : 'PUT',
      headers,
      body,
    });
    const payload = (await response.json()) as ApiResponse;

    if (!response.ok) {
      throw new Error(this.message(payload, 'Não foi possível salvar os dados do motorista.'));
    }

    if (!this.isDriver(payload.driver)) {
      throw new Error('A resposta do Core esta incompleta.');
    }

    return this.message(payload, 'Dados do motorista salvos com sucesso.');
  }

  async listDrivers(): Promise<SupervisorDriver[]> {
    const token = this.getToken();
    const response = await fetch(`${SUPERVISOR_API_URL}/drivers`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const payload = (await response.json()) as ApiResponse;

    if (!response.ok) {
      throw new Error(this.message(payload, 'Nao foi possivel carregar os motoristas.'));
    }

    if (!Array.isArray(payload.drivers) || !payload.drivers.every(this.isSupervisorDriver)) {
      throw new Error('A resposta do Core para os motoristas esta incompleta.');
    }

    return payload.drivers;
  }

  async loadManagement(): Promise<{ invites: ManagementPerson[]; supervisors: ManagementPerson[] }> {
    const response = await fetch(`${SUPERVISOR_API_URL}/drivers/management`, {
      headers: { Authorization: `Bearer ${this.getToken()}` },
    });
    const body = await response.json();
    if (!response.ok) throw new Error(this.message(body, 'Não foi possível carregar a gestão.'));
    return body;
  }

  async decide(kind: ManagementKind, id: number, decision: 'approve' | 'remove'): Promise<string> {
    const response = await fetch(`${SUPERVISOR_API_URL}/drivers/management/${kind}/${id}/${decision}`, {
      method: 'POST', headers: { Authorization: `Bearer ${this.getToken()}` },
    });
    const body = await response.json();
    if (!response.ok) throw new Error(this.message(body, 'Não foi possível registrar a decisão.'));
    return this.message(body, 'Decisão registrada.');
  }

  async loadDriverLocation(id: number): Promise<{ location: DriverLocation | null; alert: SupervisorDriver['gpsAlert'] }> {
    const response = await fetch(`${SUPERVISOR_API_URL}/drivers/${id}/location`, {
      headers: { Authorization: `Bearer ${this.getToken()}` },
    });
    if (!response.ok) {
      throw new Error(this.message(await response.json(), 'Não foi possível consultar o GPS.'));
    }
    return response.json();
  }

  async listDriverChecklists(id: number, before: number | null): Promise<DriverChecklistPage> {
    const query = before === null ? '' : `?before=${before}`;
    const response = await fetch(`${SUPERVISOR_API_URL}/drivers/${id}/checklists${query}`, {
      headers: { Authorization: `Bearer ${this.getToken()}` },
    });
    if (!response.ok) {
      throw new Error(this.message(await response.json(), 'Não foi possível carregar os checklists.'));
    }

    return await response.json() as DriverChecklistPage;
  }

  async loadChecklistPhoto(driverId: number, checklistId: number, stage: 'departure' | 'return', photo: string): Promise<Blob> {
    const response = await fetch(
      `${SUPERVISOR_API_URL}/drivers/${driverId}/checklists/${checklistId}/photos/${stage}/${encodeURIComponent(photo)}`,
      { headers: { Authorization: `Bearer ${this.getToken()}` } },
    );
    if (!response.ok) {
      throw new Error(this.message(await response.json(), 'Não foi possível abrir a foto.'));
    }
    return response.blob();
  }

  async listVehicles(): Promise<SupervisorVehicle[]> {
    const token = this.getToken();
    const response = await fetch(`${SUPERVISOR_API_URL}/vehicles`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const payload = (await response.json()) as ApiResponse;

    if (!response.ok) {
      throw new Error(this.message(payload, 'Nao foi possivel carregar os veiculos.'));
    }

    if (!Array.isArray(payload.vehicles) || !payload.vehicles.every(this.isSupervisorVehicle)) {
      throw new Error('A resposta do Core para os veiculos esta incompleta.');
    }

    return payload.vehicles;
  }

  async createVehicle(input: VehicleRegistration): Promise<string> {
    const token = this.getToken();
    const response = await fetch(`${SUPERVISOR_API_URL}/vehicles`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
    const payload = (await response.json()) as ApiResponse;

    if (!response.ok) {
      throw new Error(this.message(payload, 'Nao foi possivel cadastrar o veiculo.'));
    }

    if (!this.isSupervisorVehicle(payload.vehicle)) {
      throw new Error('A resposta do Core para o veiculo esta incompleta.');
    }

    return this.message(payload, 'Veiculo cadastrado com sucesso.');
  }

  private getToken(): string {
    const token = this.readStoredToken();
    if (!token) {
      throw new Error('Entre novamente para acessar os dados operacionais.');
    }

    return token;
  }

  private readStoredToken(): string | null {
    const keys = [this.tokenStorageKey(), ...LEGACY_TOKEN_STORAGE_KEYS];
    for (const key of new Set(keys)) {
      const token = localStorage.getItem(key) ?? sessionStorage.getItem(key);
      if (token) {
        if (!localStorage.getItem(key)) {
          localStorage.setItem(key, token);
          sessionStorage.removeItem(key);
        }
        return token;
      }
    }
    return null;
  }

  private storeToken(token: string): void {
    this.clearStoredToken();
    localStorage.setItem(this.tokenStorageKey(), token);
  }

  private clearStoredToken(): void {
    for (const key of LEGACY_TOKEN_STORAGE_KEYS) {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    }
  }

  private tokenStorageKey(): string {
    return document.documentElement.dataset['portal'] === 'manager'
      ? 'veredas-manager-token'
      : 'veredas-supervisor-token';
  }

  private isSupervisor(value: unknown): value is SupervisorIdentity {
    if (typeof value !== 'object' || null === value) {
      return false;
    }

    const supervisor = value as Record<string, unknown>;

    return (
      typeof supervisor['id'] === 'number' &&
      typeof supervisor['fullName'] === 'string' &&
      typeof supervisor['username'] === 'string'
    );
  }

  private isDriver(value: unknown): boolean {
    if (typeof value !== 'object' || null === value) {
      return false;
    }

    const driver = value as Record<string, unknown>;

    return (
      typeof driver['id'] === 'number' &&
      typeof driver['fullName'] === 'string' &&
      typeof driver['username'] === 'string'
    );
  }

  private isSupervisorDriver(value: unknown): value is SupervisorDriver {
    if (typeof value !== 'object' || null === value) {
      return false;
    }

    const driver = value as Record<string, unknown>;

    return (
      typeof driver['id'] === 'number' &&
      typeof driver['fullName'] === 'string' &&
      typeof driver['username'] === 'string' &&
      typeof driver['status'] === 'string' &&
      typeof driver['isOnline'] === 'boolean' &&
      (null === driver['currentVehicle'] || (
        typeof driver['currentVehicle'] === 'object' &&
        null !== driver['currentVehicle'] &&
        typeof (driver['currentVehicle'] as Record<string, unknown>)['plate'] === 'string'
      ))
    );
  }

  private isSupervisorVehicle(value: unknown): value is SupervisorVehicle {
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
      typeof vehicle['accessible'] === 'boolean' &&
      typeof vehicle['operationalStatus'] === 'string'
    );
  }

  private message(payload: ApiResponse, fallback: string): string {
    return typeof payload.message === 'string' ? payload.message : fallback;
  }
}
