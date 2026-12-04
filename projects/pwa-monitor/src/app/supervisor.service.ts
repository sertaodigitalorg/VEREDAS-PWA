import { Injectable } from '@angular/core';

const SUPERVISOR_API_URL = 'http://localhost:8000/api/v1/supervisor';
const TOKEN_STORAGE_KEY = 'veredas-supervisor-token';

export interface SupervisorIdentity {
  id: number;
  fullName: string;
  username: string;
}

export interface SupervisorRegistration {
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

    sessionStorage.setItem(TOKEN_STORAGE_KEY, payload.accessToken);
    return payload.supervisor;
  }

  async restoreSession(): Promise<SupervisorIdentity | null> {
    const token = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) {
      return null;
    }

    const response = await fetch(`${SUPERVISOR_API_URL}/auth/session`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (response.status === 401) {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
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
    const token = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) {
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
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  }

  async createDriver(input: DriverRegistration): Promise<string> {
    const token = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) {
      throw new Error('Entre novamente para cadastrar motoristas.');
    }

    const response = await fetch(`${SUPERVISOR_API_URL}/drivers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
    const payload = (await response.json()) as ApiResponse;

    if (!response.ok) {
      throw new Error(this.message(payload, 'Nao foi possivel cadastrar o motorista.'));
    }

    if (!this.isDriver(payload.driver)) {
      throw new Error('A resposta do Core esta incompleta.');
    }

    return this.message(payload, 'Motorista cadastrado com sucesso.');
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
    const token = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) {
      throw new Error('Entre novamente para acessar os dados operacionais.');
    }

    return token;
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
