import { z } from "zod";

// =========================================================================
// 📦 MigrationData
// =========================================================================
const migrationStatus = z.enum(["idle", "collecting", "confirming", "origem_cancelando", "origem_login", "origem_editando_onu", "origem_descadastrando", "destino_ready", "destino_ativando", "destino_provisionando", "done", "error"]).catch("idle");

const stepId = z.enum(["collect", "cancel_contract", "change_login", "edit_onu", "deauth_onu", "find_client_destino", "launch_svas", "change_plan_destino", "activate_client", "auth_onu", "tl1", "check_signal", "check_online", "set_fixed_ip"]);

export const MigrationDataSchema = z
  .object({
    loginOriginal: z.string().catch(""),
    loginAlterado: z.string().catch(""),
    servicoIdOrigem: z.string().catch(""),
    onuIdOrigem: z.string().catch(""),
    oltId: z.string().catch(""),
    oltNome: z.string().catch(""),
    ponId: z.string().catch(""),
    ponLabel: z.string().catch(""),
    serial: z.string().catch(""),
    templateNome: z.string().catch(""),
    ident: z.string().catch(""),
    onuLogin: z.string().catch(""),
    onuPassword: z.string().catch(""),
    wifiSsid: z.string().catch(""),
    wifiPassword: z.string().catch(""),
    wifiChannel: z.string().catch(""),
    wifiSsid5: z.string().catch(""),
    wifiPassword5: z.string().catch(""),
    wifiChannel5: z.string().catch(""),
    status: migrationStatus,
    completedSteps: z.array(stepId).catch([]),
    timestamp: z.number().catch(0),
    servicoIdDestino: z.string().catch(""),
    session_disconnected: z.boolean().optional().catch(false),
    checkOnlineStartTime: z.number().optional(),
    retryCount: z.number().optional(),
    lastAttemptStep: z.string().optional(),
    contratoIdOrigem: z.string().optional().catch(""),
    contratoIdDestino: z.string().optional().catch(""),
    clienteIdOrigem: z.string().optional().catch(""),
    nomeCliente: z.string().optional().catch(""),
    documentoCliente: z.string().optional().catch(""),
    ip: z.string().optional().catch(""),
    searchContractId: z.string().optional().catch(""),
    migrationQueue: z.array(z.string()).optional(),
    currentQueueIndex: z.number().optional(),
    contratoInfoOrigem: z
      .object({
        plano: z.string(),
        login: z.string(),
        valor: z.string(),
        id: z.string(),
      })
      .optional(),
    isSaidaClicked: z.boolean().optional().catch(false),
    suggestedEquipment: z
      .object({
        id: z.string(),
        label: z.string(),
        serial: z.string().optional(),
      })
      .nullable()
      .optional()
      .catch(null),
    hasSearchedSuggestion: z.boolean().optional().catch(false),
    svaChangePlan: z.boolean().optional().catch(false),
    svaContractTemplate: z.string().optional().catch(""),
    svaInternetPlan: z.string().optional().catch(""),
    svaServicesQueue: z.array(z.string()).optional().catch([]),
    svaActiveService: z.string().nullable().optional().catch(null),
    svaIsServiceFormSubmitted: z.boolean().optional().catch(false),
    svaPlanChanged: z.boolean().optional().catch(false),
  })
  .passthrough();

// =========================================================================
// 📦 ServicosData
// =========================================================================
export const ServicosDataSchema = z
  .object({
    contractId: z.string().catch(""),
    internetServiceId: z.string().optional(),
    servicesQueue: z.array(z.string()).catch([]),
    activeService: z.string().nullable().catch(null),
    status: z.enum(["idle", "running", "completed", "error"]).catch("idle"),
    logs: z.array(z.string()).catch([]),
    isServiceFormSubmitted: z.boolean().catch(false),
    timestamp: z.number().catch(0),
    changePlan: z.boolean().optional(),
    contractTemplate: z.string().optional(),
    internetPlan: z.string().optional(),
    planChanged: z.boolean().optional(),
  })
  .passthrough();

export const ServicosSavedConfigSchema = z
  .object({
    selectedPresetId: z.string().catch(""),
    selectedServices: z.array(z.string()).catch([]),
    changePlan: z.boolean().catch(false),
    contractTemplate: z.string().catch(""),
    internetPlan: z.string().catch(""),
  })
  .passthrough()
  .catch({
    selectedPresetId: "",
    selectedServices: [],
    changePlan: false,
    contractTemplate: "",
    internetPlan: "",
  });

// =========================================================================
// 📦 UiSettings
// =========================================================================
const workModeEnum = z.enum(["migration", "comodato", "servicos", "menu"]).catch("menu");

export const UiSettingsSchema = z
  .object({
    isStepsVisible: z.boolean().catch(false),
    isStatusVisible: z.boolean().catch(false),
    opacity: z.number().catch(0.95),
    isEnabled: z.boolean().catch(true),
    isMasterEnabled: z.boolean().catch(true),
    isFullyAutomatic: z.boolean().catch(false),
    isDeveloperMode: z.boolean().catch(false),
    isSimulationMode: z.boolean().catch(false),
    showDataPreview: z.boolean().catch(true),
    disableOltAltoAlert: z.boolean().catch(false),
    showWorkPace: z.boolean().catch(false),
    disableAutoStartTimer: z.boolean().catch(false),
    autoNextInQueue: z.boolean().catch(false),
    autoConfirm: z.boolean().catch(false),
    autoSkipOfflineAndMigrated: z.boolean().catch(true),
    currentMode: workModeEnum,
    comodatoOption: z.string().nullable().catch(null),
    autoSkipCompletedComodato: z.boolean().optional().catch(true),
    autoSkipIfComodatoLaunched: z.boolean().optional().catch(true),
    skipResetOnu: z.boolean().optional().catch(true),
    showHistory: z.boolean().optional().catch(false),
    sidebarWidth: z.enum(["compact", "default", "expanded"]).optional().catch("default"),
  })
  .passthrough()
  .catch({
    isStepsVisible: false,
    isStatusVisible: false,
    opacity: 0.95,
    isEnabled: true,
    isMasterEnabled: true,
    isFullyAutomatic: false,
    isDeveloperMode: false,
    isSimulationMode: false,
    showDataPreview: true,
    disableOltAltoAlert: false,
    showWorkPace: false,
    disableAutoStartTimer: false,
    autoNextInQueue: false,
    autoConfirm: false,
    autoSkipOfflineAndMigrated: true,
    currentMode: "menu" as const,
    comodatoOption: null,
  });

// =========================================================================
// 📦 MigrationStats
// =========================================================================
export const MigrationStatsSchema = z
  .object({
    totalSeconds: z.number().catch(0),
    count: z.number().catch(0),
  })
  .passthrough()
  .catch({ totalSeconds: 0, count: 0 });

// =========================================================================
// 📦 MigrationHistoryItem
// =========================================================================
export const MigrationHistoryItemSchema = z
  .object({
    login: z.string().catch(""),
    nome: z.string().catch(""),
    timestamp: z.number().catch(0),
  })
  .passthrough();

// =========================================================================
// 📦 WorkSettings
// =========================================================================
export const WorkSettingsSchema = z
  .object({
    startTime: z.string().catch("08:00"),
    endTime: z.string().catch("18:00"),
    lunchStart: z.string().catch("12:00"),
    lunchEnd: z.string().catch("13:00"),
    dailyGoal: z.number().catch(100),
    isLunchTaken: z.boolean().catch(false),
  })
  .passthrough()
  .catch({
    startTime: "08:00",
    endTime: "18:00",
    lunchStart: "12:00",
    lunchEnd: "13:00",
    dailyGoal: 100,
    isLunchTaken: false,
  });

// =========================================================================
// 📦 GlobalQueue
// =========================================================================
export const GlobalQueueSchema = z
  .object({
    queue: z.array(z.string()).catch([]),
    index: z.number().catch(0),
    statuses: z.record(z.string(), z.string()).optional().catch({}),
    tabAssignments: z.record(z.string(), z.number().transform(String)).optional().catch({}),
    contractToTaskMap: z.record(z.string(), z.string()).optional().catch({}),
  })
  .passthrough();
