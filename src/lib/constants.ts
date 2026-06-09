/**
 * 🛰️ NEXUS SGP - CONSTANTES COMPARTILHADAS (constants.ts)
 *
 * Centraliza valores que são reutilizados por múltiplos módulos,
 * evitando duplicação e garantindo consistência entre Sidebar.tsx
 * e os módulos de migração/comodato.
 */

import type { MigrationData } from '../types/migration';

/**
 * Estado inicial vazio de uma migração.
 * Usado como template para reset e inicialização de estado.
 * Importar daqui em vez de redeclarar localmente.
 */
export const INITIAL_DATA: MigrationData = {
  loginOriginal: '',
  loginAlterado: '',
  serial: '',
  oltNome: '',
  oltId: '',
  ponLabel: '',
  ponId: '',
  templateNome: '',
  ident: '',
  servicoIdOrigem: '',
  onuIdOrigem: '',
  onuLogin: '',
  onuPassword: '',
  wifiSsid: '',
  wifiPassword: '',
  wifiChannel: '',
  wifiSsid5: '',
  wifiPassword5: '',
  wifiChannel5: '',
  status: 'idle',
  completedSteps: [],
  timestamp: 0,
  servicoIdDestino: '',
  session_disconnected: false,
  contratoIdOrigem: '',
  contratoIdDestino: '',
  nomeCliente: '',
  ip: '',
  clienteIdOrigem: '',
  documentoCliente: '',
  searchContractId: '',
  contratoInfoOrigem: undefined,
  isSaidaClicked: false,
  suggestedEquipment: null,
  hasSearchedSuggestion: false,
};
