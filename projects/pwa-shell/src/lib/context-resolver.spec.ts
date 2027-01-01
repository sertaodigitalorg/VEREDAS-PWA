import {
  getCoreAppUrl,
  getHubAppUrl,
  getManagerAppUrl,
  getRoleAppUrl,
  isLocalPwaDevelopment,
  isRoleChannelAvailable,
} from './context-resolver';

const localLocation = {
  hostname: 'localhost',
  origin: 'http://localhost:4402',
  port: '4402',
  protocol: 'http:',
};

const homologationLocation = {
  hostname: 'veredas.example.org',
  origin: 'https://veredas.example.org',
  port: '',
  protocol: 'https:',
};

describe('PWA environment URLs', () => {
  it('preserves the documented local development ports', () => {
    expect(isLocalPwaDevelopment(localLocation)).toBeTrue();
    expect(getCoreAppUrl(localLocation)).toBe('http://localhost:8000');
    expect(getRoleAppUrl('motorista', localLocation)).toBe('http://localhost:4402');
    expect(getRoleAppUrl('paciente', localLocation)).toBe('http://localhost:4404');
    expect(isRoleChannelAvailable('paciente', localLocation)).toBeTrue();
    expect(getHubAppUrl(localLocation)).toBe('http://localhost:4400');
    expect(getManagerAppUrl(localLocation)).toBe('http://localhost:4405/');
  });

  it('uses only published channels and the public modules hub outside local development', () => {
    expect(isLocalPwaDevelopment(homologationLocation)).toBeFalse();
    expect(getCoreAppUrl(homologationLocation)).toBe('https://veredas.example.org');
    expect(getRoleAppUrl('aluno', homologationLocation)).toBe(
      'https://veredas.example.org/canais/aluno/',
    );
    expect(getRoleAppUrl('motorista', homologationLocation)).toBe(
      'https://veredas.example.org/canais/motorista/',
    );
    expect(getRoleAppUrl('monitor', homologationLocation)).toBe(
      'https://veredas.example.org/canais/supervisor/',
    );
    expect(isRoleChannelAvailable('paciente', homologationLocation)).toBeFalse();
    expect(getRoleAppUrl('paciente', homologationLocation)).toBe('');
    expect(getHubAppUrl(homologationLocation)).toBe(
      'https://veredas.example.org/pt_BR/modules',
    );
    expect(getManagerAppUrl(homologationLocation)).toBe(
      'https://veredas.example.org/canais/gestor/',
    );
  });
});
