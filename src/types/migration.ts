export interface MigrationData {
  // Identidade
  loginOriginal: string; // ex: "vhdeoliveira"
  loginAlterado: string; // ex: "vhdeoliveira1"
  servicoIdOrigem: string; // ID numérico do serviço no .35
  onuIdOrigem: string; // ID da ONU no .35 (da URL /onu/<ID>/edit/)

  // OLT
  oltId: string; // ID da OLT (da URL /olt/<ID>/auth/onu/)
  oltNome: string; // Nome da OLT
  ponId: string; // ID do PON (value do select #id_pon)
  ponLabel: string; // Label do PON (Slot X - PON Y)

  // ONU
  serial: string; // phy_addr / serial da ONU (ex: "ALCLFC527CDC")
  templateNome: string; // nome do template
  ident: string;
  onuLogin: string;
  onuPassword: string;

  // Wi-Fi
  wifiSsid: string;
  wifiPassword: string;
  wifiChannel: string;
  wifiSsid5: string;
  wifiPassword5: string;
  wifiChannel5: string;

  // Controle
  status: MigrationStatus;
  completedSteps: StepId[];
  timestamp: number;
  servicoIdDestino: string; // ID numérico do serviço no .53
  session_disconnected?: boolean; // Se a sessão duplicada foi desconectada antes de descadastrar
  checkOnlineStartTime?: number; // Timestamp de quando começou a vigia online
  retryCount?: number; // Contador de tentativas de uma etapa
  lastAttemptStep?: string; // Nome da última etapa tentada
  contratoIdOrigem?: string;
  contratoIdDestino?: string;
  clienteIdOrigem?: string;
  nomeCliente?: string;
  documentoCliente?: string;
  ip?: string;
  searchContractId?: string; // ID temporário usado para busca e navegação automática
  migrationQueue?: string[]; // Lista de contratos para migração em lote
  currentQueueIndex?: number; // Índice atual na fila
  contratoInfoOrigem?: {
    plano: string;
    login: string;
    valor: string;
    id: string;
  };
  isSaidaClicked?: boolean;
  suggestedEquipment?: { id: string; label: string; serial?: string } | null;
  hasSearchedSuggestion?: boolean;
  svaChangePlan?: boolean;
  svaContractTemplate?: string;
  svaInternetPlan?: string;
  svaServicesQueue?: string[];
  svaActiveService?: string | null;
  svaIsServiceFormSubmitted?: boolean;
  svaPlanChanged?: boolean;
}

export const INITIAL_MIGRATION_DATA: MigrationData = {
  loginOriginal: "",
  loginAlterado: "",
  serial: "",
  oltNome: "",
  oltId: "",
  ponLabel: "",
  ponId: "",
  templateNome: "",
  ident: "",
  servicoIdOrigem: "",
  onuIdOrigem: "",
  onuLogin: "",
  onuPassword: "",
  wifiSsid: "",
  wifiPassword: "",
  wifiChannel: "",
  wifiSsid5: "",
  wifiPassword5: "",
  wifiChannel5: "",
  status: "idle",
  completedSteps: [],
  timestamp: Date.now(),
  servicoIdDestino: "",
  session_disconnected: false,
  contratoIdOrigem: "",
  contratoIdDestino: "",
  nomeCliente: "",
  ip: "",
  clienteIdOrigem: "",
  documentoCliente: "",
  searchContractId: "",
  contratoInfoOrigem: undefined,
  isSaidaClicked: false,
  suggestedEquipment: null,
  hasSearchedSuggestion: false,
  svaChangePlan: false,
  svaContractTemplate: "",
  svaInternetPlan: "",
  svaServicesQueue: [],
  svaActiveService: null,
  svaIsServiceFormSubmitted: false,
  svaPlanChanged: false,
};

type MigrationStatus =
  | "idle"
  | "collecting"
  | "confirming"
  | "origem_cancelando"
  | "origem_login"
  | "origem_editando_onu"
  | "origem_descadastrando"
  | "destino_ready"
  | "destino_ativando"
  | "destino_provisionando"
  | "done"
  | "error";

export type StepId =
  | "collect"
  | "cancel_contract"
  | "change_login"
  | "edit_onu"
  | "deauth_onu"
  | "find_client_destino"
  | "launch_svas"
  | "change_plan_destino"
  | "activate_client"
  | "auth_onu"
  | "tl1"
  | "check_signal"
  | "check_online"
  | "set_fixed_ip";
