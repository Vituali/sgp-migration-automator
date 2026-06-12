/**
 * 🚀 NEXUS SGP - MÓDULO DE MIGRAÇÃO (MigrationModule.tsx)
 *
 * Componente modular que contém a interface do usuário e as ações de
 * fluxo de trabalho para a migração de logins e ONUs do SGP .35 para o SGP .53.
 *
 * DESIGN PRINCIPLE:
 * - Toda a lógica pesada de automação da DOM e Chrome Storage é consumida via Props
 *   delegadas do Sidebar.tsx/hooks, mantendo este módulo focado estritamente na
 *   apresentação visual e interação de botões.
 *
 * INTELIGÊNCIA INTEGRADA:
 * 1. Mapeamento condicional de passos com base no modelo/marca da ONU (Alcatel vs FHTT vs NBEL).
 * 2. Salvaguarda de host ('isDestino'): Exibe aviso bloqueador amigável se o usuário tentar
 *    iniciar o fluxo em SGP de destino (.53) sem um contrato ativo no .35.
 * 3. Filas globais e estimadores de tempo médio baseados no histórico de storage local.
 */

import React from "react";
import { storage, type MigrationHistoryItem } from "../../lib/storage";
import { sgp } from "../../lib/sgp";
import { toast } from "../../lib/toast";
import { SELECTORS } from "../../lib/selectors";
import type { MigrationData, StepId } from "../../types/migration";
import {
  StepList,
  DataPreview,
  WorkPace,
  SidebarHistory,
  ContractSearch,
  SharedQueuePanel,
} from "../../content/components";
import { findContractLink } from "../../lib/domHelpers";

interface MigrationModuleProps {
  setWorkMode: (mode: "menu" | "migration" | "comodato") => void;
  screen: string;
  data: MigrationData;
  updateData: (updates: Partial<MigrationData>) => void;
  count: number;
  stats: { totalSeconds: number; count: number };
  showHistory: boolean;
  setShowHistory: (val: boolean) => void;
  history: MigrationHistoryItem[];
  queue: string[];
  queueIndex: number;
  queueStatuses: Record<string, string>;
  queueTabAssignments: Record<number, string>;
  showQueueStatus: boolean;
  setShowQueueStatus: (val: boolean) => void;
  queueLogins?: Record<string, string>;
  showWorkPace: boolean;
  isStatusVisible: boolean;
  isOffline: boolean;
  isMigrated: boolean;
  startMigrationCountdown: number;
  provisionCountdown: number;
  showDataPreview: boolean;
  isProcessing: boolean;
  isProcessingRef: React.MutableRefObject<boolean>;
  hasSignal: boolean;
  isNavigatingToTl1: boolean;
  setIsNavigatingToTl1: (val: boolean) => void;
  refreshCountdown: number;
  hasOpticsData: boolean;
  hasTerminalError: boolean;
  isSearchingOnu: boolean;
  isFullyAutomatic: boolean;
  currentServiceStatus: string;
  isStepsVisible: boolean;
  setIsStepsVisible: (val: boolean) => void;
  setShowQueueModal: (val: boolean) => void;
  queueInput: string;
  setQueueInput: (val: string) => void;
  skipResetOnu: boolean;

  // Handlers
  handleDecrement: () => void;
  handleIncrement: (recordInHistory: boolean) => void;
  handleResetCount: () => void;
  handleNextInQueue: () => void;
  handleClearQueue: () => void;
  handleToggleStep: (stepId: StepId) => void;
  handleStartMigration: (bypass?: boolean) => void;
  handleConfirmGathered: () => void;
  handleReset: () => void;
  handleGoToCancel: () => void;
  handleGoToChangeLogin: () => void;
  handleDeauth: () => void;
  handleOpenDestinoSearch: (
    keepParams?: boolean,
    forceNewTab?: boolean,
    customData?: MigrationData
  ) => void;
  handleCancel: () => void;
  handleChangeLogin: () => void;
  handleSetFixedIp: () => void;
  handleSearchOnu: () => void;
  handleProvision: () => void;
  handleActivate: () => void;
  handleFinishAndReset: (closeTab?: boolean) => void;
  handleFinishAndGoToComodato: () => void;
}

const INITIAL_DATA: MigrationData = {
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
};

export const MigrationModule: React.FC<MigrationModuleProps> = ({
  setWorkMode,
  screen,
  data,
  updateData,
  count,
  stats,
  showHistory,
  setShowHistory,
  history,
  queue,
  queueIndex,
  queueStatuses,
  queueTabAssignments,
  showQueueStatus,
  setShowQueueStatus,
  queueLogins,
  showWorkPace,
  isStatusVisible,
  isOffline,
  isMigrated,
  startMigrationCountdown,
  provisionCountdown,
  showDataPreview,
  isProcessing,
  isProcessingRef,
  isNavigatingToTl1,
  setIsNavigatingToTl1,
  refreshCountdown,
  hasOpticsData,
  hasTerminalError,
  isSearchingOnu,
  isFullyAutomatic,
  currentServiceStatus,
  isStepsVisible,
  setIsStepsVisible,
  setShowQueueModal,
  skipResetOnu,

  // Handlers
  handleDecrement,
  handleIncrement,
  handleResetCount,
  handleNextInQueue,
  handleClearQueue,
  handleToggleStep,
  handleStartMigration,
  handleConfirmGathered,
  handleReset,
  handleGoToCancel,
  handleGoToChangeLogin,
  handleDeauth,
  handleOpenDestinoSearch,
  handleCancel,
  handleChangeLogin,
  handleSetFixedIp,
  handleSearchOnu,
  handleProvision,
  handleActivate,
  handleFinishAndReset,
  handleFinishAndGoToComodato,
}) => {
  void handleFinishAndGoToComodato;

  // =========================================================================
  // 🧠 MAPEAMENTO CONDICIONAL DE ETAPAS (ALCATEL vs FHTT vs NBEL)
  // =========================================================================
  // ONUs sensíveis (FHTT e NBEL) possuem fluxos diferenciados:
  // - ONUs FHTT e NBEL pulam a etapa de edição de ONU no .35 (edit_onu) para evitar loops/bugs.
  // - ONUs FHTT realizam "Reset de ONU" no lugar do TL1 convencional.
  // - ONUs NBEL pulam o envio do comando de terminal TL1 completamente.
  const isFHTT = (data.serial || "").toUpperCase().startsWith("FHTT");
  const isNBEL = (data.serial || "").toUpperCase().startsWith("NBEL");
  const isSensitiveModel = isFHTT || isNBEL;

  // Lista dinâmica de passos a serem exibidos no painel lateral
  const steps: { id: StepId; label: string }[] = [
    { id: "collect" as StepId, label: "Coleta de dados" },
    { id: "cancel_contract" as StepId, label: "Cancelar contrato no .35" },
    { id: "change_login" as StepId, label: "Alterar login no .35" },
    ...(!isSensitiveModel
      ? [{ id: "edit_onu" as StepId, label: "Editar ONU no .35" }]
      : []),
    { id: "deauth_onu" as StepId, label: "Descadastrar ONU no .35" },
    { id: "find_client_destino" as StepId, label: "Encontrar cliente no .53" },
    { id: "activate_client" as StepId, label: "Ativar o cliente no .53" },
    ...(data.ip
      ? [{ id: "set_fixed_ip" as StepId, label: "Setar IP Fixo no .53" }]
      : []),
    { id: "auth_onu" as StepId, label: "Provisionar no .53" },
    {
      id: "tl1" as StepId,
      label: isFHTT
        ? "Resetar ONU (FHTT)"
        : isNBEL
          ? "Pular TL1 (NBEL)"
          : "Comando TL1 (Alcatel)",
    },
    { id: "check_online" as StepId, label: "Verificar Conexão (Online)" },
  ];

  const isDestino = window.location.host.includes("53");
  const tl1Done = (data.completedSteps || []).includes("tl1");

  // =========================================================================
  // ⏳ CÁLCULO E OVERRIDES DA ETAPA ATUAL (CURRENT STEP)
  // =========================================================================
  // Identifica dinamicamente a primeira etapa não concluída ou força
  // a etapa ativa com base na detecção da tela atual do navegador.
  let currentStep = steps.find(
    (s) => !(data.completedSteps || []).includes(s.id)
  )?.id;

  // Força etapa corrente baseada na tela/URL do SGP carregada no momento
  if (screen === "destino_onu_tl1") currentStep = "tl1";
  if (screen === "destino_status_add") currentStep = "activate_client";
  if (screen === "origem_contrato_cancel") currentStep = "cancel_contract";
  if (screen === "origem_login_change") currentStep = "change_login";
  if (screen === "origem_onu_edit") currentStep = "edit_onu";
  if (screen === "destino_fttx") currentStep = "tl1";
  if (
    screen === "destino_ip_add" &&
    data.ip &&
    !(data.completedSteps || []).includes("set_fixed_ip")
  )
    currentStep = "set_fixed_ip";

  // Se o usuário está fisicamente no servidor .53 de destino, o indicador do painel lateral
  // pula etapas pendentes de origem para focar nas ações do destino de forma intuitiva
  if (
    (isDestino && currentStep && currentStep.toString().includes("origem_")) ||
    currentStep === "cancel_contract" ||
    currentStep === "change_login" ||
    currentStep === "edit_onu" ||
    currentStep === "deauth_onu"
  ) {
    currentStep = steps.find(
      (s) =>
        s.id.startsWith("find_client_") ||
        s.id === "activate_client" ||
        s.id === "auth_onu"
    )?.id;
  }
  const handlePlayQueueItem = React.useCallback(
    async (currentId: string) => {
      // Desativa o modo automático para evitar loops de auto-skip e permitir inspeção manual
      await storage.setUiSettings({ isFullyAutomatic: false });

      const backupKey = `sgp_migration_backup_${currentId}`;
      const result = await chrome.storage.local.get(backupKey);
      const backupData = result[backupKey] as MigrationData | undefined;

      if (backupData && backupData.loginOriginal) {
        await updateData(backupData);
        toast.success(
          `Progresso restaurado para o contrato ${currentId}! (Modo Auto Pausado)`
        );

        const isOrigemDone =
          backupData.status.startsWith("destino_") ||
          (backupData.completedSteps || []).includes("deauth_onu" as StepId);
        if (isOrigemDone) {
          handleOpenDestinoSearch(true, false, backupData);
        } else {
          sgp.autoSearchContract(currentId);
        }
      } else {
        await updateData({ ...INITIAL_DATA, searchContractId: currentId });
        toast.info(
          `Iniciando busca do contrato ${currentId}... (Modo Auto Pausado)`
        );
        sgp.autoSearchContract(currentId);
      }
    },
    [updateData, handleOpenDestinoSearch]
  );

  return (
    <>
      <div className="sgp-migration-module animate-fade">
        {/* Cabeçalho do Módulo de Migração */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "4px 12px 16px 12px",
          }}
        >
          <span
            style={{
              fontSize: "0.7rem",
              fontWeight: "bold",
              color: "var(--sgp-accent)",
              opacity: 0.8,
              textTransform: "uppercase",
              letterSpacing: "1px",
            }}
          >
            🚀 Módulo: Migração
          </span>
          {data.status === "idle" && (
            <button
              className="sgp-btn sgp-btn-secondary"
              style={{
                padding: "4px 8px",
                fontSize: "0.65rem",
                width: "auto",
                background: "rgba(255,255,255,0.05)",
                opacity: 0.6,
              }}
              onClick={async () => {
                setWorkMode("menu");
                await storage.setUiSettings({ currentMode: "menu" });
              }}
            >
              Mudar Módulo
            </button>
          )}
        </div>

        {screen !== "destino_auth_onu" && (
          <div className="sgp-counter-card animate-fade">
            <div className="sgp-counter-title">Migrações Concluídas</div>
            <div className="sgp-counter-main">
              <div className="sgp-counter-value">{count}</div>

              {stats.count > 0 && (
                <div className="sgp-stats-mini">
                  <div className="sgp-stats-label">Tempo Médio</div>
                  <div className="sgp-stats-value">
                    {Math.floor(stats.totalSeconds / stats.count / 60)}m{" "}
                    {Math.floor((stats.totalSeconds / stats.count) % 60)}s
                  </div>
                </div>
              )}
            </div>
            <div className="sgp-counter-controls">
              <button
                title="Reduzir"
                className="sgp-counter-btn sgp-counter-btn-minus"
                onClick={handleDecrement}
              >
                −
              </button>
              <button
                title="Aumentar"
                className="sgp-counter-btn sgp-counter-btn-plus"
                onClick={() => handleIncrement(true)}
              >
                +
              </button>
              <button
                title="Lista de Clientes"
                className={`sgp-counter-btn ${showHistory ? "active" : ""}`}
                onClick={() => setShowHistory(!showHistory)}
              >
                📜
              </button>
              <button
                title="Zerar Tudo"
                className="sgp-counter-btn sgp-counter-btn-reset"
                onClick={handleResetCount}
              >
                ↺
              </button>
            </div>

            <SidebarHistory showHistory={showHistory} history={history} />
          </div>
        )}

        {data.status === "idle" && showWorkPace && (
          <WorkPace currentCount={count} />
        )}

        {isStatusVisible && data.status !== "idle" && (
          <div className="sgp-status-debug-panel animate-fade">
            <div className="sgp-status-debug-row">
              <span className="sgp-debug-label">Status:</span>
              <span
                className={`sgp-status-badge ${(data.status || "idle").startsWith("destino_") ? "destino_" : data.status}`}
              >
                {(
                  {
                    idle: "AGUARDANDO INÍCIO",
                    collecting: "COLETANDO DADOS",
                    confirming: "CONFIRMANDO COLETA",
                    origem_cancelando: "CANCELANDO CONTRATO (.35)",
                    origem_login: "ALTERANDO LOGIN (.35)",
                    origem_editando_onu: "EDITANDO ONU (.35)",
                    origem_descadastrando: "DESCADASTRANDO ONU (.35)",
                    destino_ready: "PRONTO P/ DESTINO (.53)",
                    destino_ativando: "ATIVANDO CLIENTE (.53)",
                    destino_provisionando: "PROVISIONANDO (.53)",
                    done: "MIGRAÇÃO CONCLUÍDA ✅",
                  } as Record<string, string>
                )[data.status || "idle"] ||
                  (data.status || "idle").toUpperCase()}
              </span>
            </div>
            <div className="sgp-status-debug-row">
              <span className="sgp-debug-label">Tela:</span>
              <span className="sgp-debug-value">
                {(
                  {
                    origem_cliente: "Contrato de internet no .35",
                    origem_servico: "Serviço no .35",
                    origem_contrato_cancel: "Cancelamento de contrato (.35)",
                    origem_login_change: "Alteração de login (.35)",
                    origem_onu_edit: "Edição de ONU (.35)",
                    origem_onu_deauth: "Descadastro de ONU (.35)",
                    destino_cliente_list: "Lista de clientes (.53)",
                    destino_cliente: "Ficha do cliente (.53)",
                    destino_servico: "Serviço no .53",
                    destino_servico_info: "Informações do serviço (.53)",
                    destino_fttx: "FTTx Detalhes (.53)",
                    destino_onu_tl1: "Terminal TL1 (.53)",
                    destino_status_add: "Ativação de status (.53)",
                    destino_ip_add: "Adicionar IP Fixo (.53)",
                    destino_auth_onu: "Cadastro de ONU (.53)",
                  } as Record<string, string>
                )[screen] ||
                  screen ||
                  "—"}
              </span>
            </div>
            <div className="sgp-log-timeline">
              <div className="sgp-log-timeline-title">📋 LOG DE ATIVIDADES</div>
              {steps.map((s) => {
                const isDone = (data.completedSteps || []).includes(s.id);
                const isActive = s.id === currentStep;
                return (
                  <div
                    key={s.id}
                    className={`sgp-log-entry ${isDone ? "done" : isActive ? "active" : "pending"}`}
                  >
                    <span className="sgp-log-icon">
                      {isDone ? "✅" : isActive ? "▶️" : "⏳"}
                    </span>
                    <span>{s.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 
          🔒 SALVAGUARDA DE SEGURANÇA: HOST DE DESTINO
          Evita que o usuário tente acionar a busca de contratos ou o card de início de fluxo
          estando no servidor de destino .53. Em vez disso, exibe um alerta de redirecionamento para o .35.
        */}
        {data.status === "idle" &&
          (isDestino ? (
            <div
              className="sgp-card sgp-card-waiting-start animate-fade"
              style={{ borderColor: "var(--sgp-error, #f38ba8)" }}
            >
              <div
                className="sgp-card-title sgp-card-waiting-title"
                style={{ color: "var(--sgp-error, #f38ba8)" }}
              >
                ⚠️ MÓDULO DE MIGRAÇÃO
              </div>
              <p className="sgp-card-waiting-desc" style={{ marginBottom: 0 }}>
                Você está no servidor de destino <b>SGP .53</b>. <br />
                <br />
                Para iniciar o fluxo de uma nova migração, por favor acesse o
                servidor de origem <b>SGP .35</b>, entre no{" "}
                <b>contrato de internet</b> do cliente e inicie a migração por
                lá.
              </p>
            </div>
          ) : (
            <div className="sgp-card sgp-card-waiting-start animate-fade">
              {!queue || queue.length === 0 ? (
                <>
                  <div className="sgp-card-title sgp-card-waiting-title">
                    🛰️ AGUARDANDO INÍCIO
                  </div>
                  <p className="sgp-card-waiting-desc">
                    Para começar, <b>pesquise o cliente</b> no SGP .35, entre no{" "}
                    <b>contrato de internet</b> dele e clique no botão{" "}
                    <b>Iniciar Migração</b> que aparecerá logo abaixo.
                  </p>
                </>
              ) : (
                <div
                  style={{
                    marginBottom: "16px",
                    fontSize: "0.75rem",
                    color: "var(--sgp-text-muted)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "4px",
                  }}
                >
                  <span
                    style={{
                      fontWeight: "bold",
                      color: "var(--sgp-accent)",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                    }}
                  >
                    🤖 MODO FILA EM LOTE ATIVO
                  </span>
                  <span>
                    Selecione um cliente na fila abaixo para iniciar. A busca
                    rápida abaixo serve como fallback manual.
                  </span>
                </div>
              )}

              <div className="sgp-mt-12">
                <ContractSearch />
              </div>

              {/* FILA DE MIGRAÇÃO EM LOTE */}
              <SharedQueuePanel
                titleLabel="FILA DE MIGRAÇÃO EM LOTE"
                queue={queue}
                queueIndex={queueIndex}
                queueStatuses={queueStatuses}
                queueTabAssignments={queueTabAssignments}
                showQueueStatus={showQueueStatus}
                setShowQueueStatus={setShowQueueStatus}
                setShowQueueModal={setShowQueueModal}
                handleClearQueue={handleClearQueue}
                handleNextInQueue={handleNextInQueue}
                onPlayQueueItem={handlePlayQueueItem}
                queueLogins={queueLogins}
              />
            </div>
          ))}

        {data.status !== "idle" && (
          <div className="sgp-card sgp-active-migration-card animate-fade">
            <div className="sgp-card-title">MIGRANDO AGORA:</div>
            <div className="sgp-flex-col-gap-4">
              <div className="sgp-flex-row-gap-8">
                <span className="sgp-active-login-val">
                  {data.loginOriginal || "---"}
                </span>
              </div>
              <div className="sgp-active-name-sub">
                👤 {data.nomeCliente || "Cliente s/ nome"}
              </div>
            </div>
          </div>
        )}

        {/* Visualização Opcional: Ativada pelo toggle */}
        {showDataPreview &&
          data.status !== "idle" &&
          !(screen === "origem_servico" && data.status === "collecting") &&
          screen !== "destino_auth_onu" && (
            <div className="animate-fade sgp-mb-16">
              <DataPreview data={data} onUpdate={updateData} />
            </div>
          )}

        <>
          <div
            className="sgp-sidebar-section-header"
            onClick={() => {
              const next = !isStepsVisible;
              setIsStepsVisible(next);
              storage.setUiSettings({ isStepsVisible: next });
            }}
          >
            <span>ETAPAS DA MIGRAÇÃO</span>
            <span>{isStepsVisible ? "▼" : "▲"}</span>
          </div>

          {isStepsVisible && (
            <StepList
              steps={steps}
              completedSteps={data.completedSteps || []}
              currentStepId={currentStep}
              onToggleStep={handleToggleStep}
            />
          )}
        </>
      </div>

      <div className="animate-fade sgp-mt-24">
        {screen === "origem_cliente" && data.status !== "idle" && (
          <div className="sgp-card sgp-card-action-in-progress animate-fade">
            <div className="sgp-card-title">📌 ENTRAR NO CONTRATO</div>
            <button
              disabled={isProcessing || undefined}
              className="sgp-btn sgp-btn-primary"
              onClick={() => {
                const links = Array.from(
                  document.querySelectorAll(
                    'a[href*="/admin/servicos/internet/"]'
                  )
                ) as HTMLElement[];
                const targetLink = findContractLink(links, data);
                if (targetLink) targetLink.click();
                else alert("Nenhum contrato de internet encontrado.");
              }}
            >
              {isProcessing ? (
                <>
                  <span className="sgp-spin">⚙️</span> Localizando e entrando...
                </>
              ) : (
                <>🚀 1. Entrar no Contrato (Internet) (Auto)</>
              )}
            </button>
          </div>
        )}

        {(screen === "destino_cliente_list" || screen === "destino_cliente") &&
          data.status !== "idle" && (
            <div className="sgp-card sgp-card-action-in-progress animate-fade">
              <div className="sgp-card-title">📌 ENTRAR NO CONTRATO</div>
              <button
                disabled={isProcessing || undefined}
                className="sgp-btn sgp-btn-success"
                onClick={() => {
                  const links = Array.from(
                    document.querySelectorAll(
                      'a[href*="/admin/servicos/internet/"], a[href*="/admin/cliente/"]'
                    )
                  ) as HTMLElement[];
                  const targetLink = findContractLink(links, data);
                  if (targetLink) {
                    console.log(
                      "[SGP] Clicando manualmente no contrato encontrado..."
                    );
                    const selector = targetLink.id
                      ? `#${targetLink.id}`
                      : 'a[href*="/admin/servicos/internet/"]';
                    sgp.clickInMainWorld(targetLink, selector);
                    if (
                      !(data.completedSteps || []).includes(
                        "find_client_destino"
                      )
                    ) {
                      updateData({
                        completedSteps: Array.from(
                          new Set([
                            ...(data.completedSteps || []),
                            "find_client_destino",
                          ])
                        ) as StepId[],
                      });
                    }
                  } else {
                    toast.error(
                      "Não identifiquei o cliente nesta lista. Por favor, entre manualmente."
                    );
                  }
                }}
              >
                {isProcessing ? (
                  <>
                    <span className="sgp-spin">⚙️</span> Localizando e
                    entrando...
                  </>
                ) : (
                  <>🚀 1. Entrar no Contrato de Destino (Auto/Manual)</>
                )}
              </button>
            </div>
          )}

        {screen === "origem_servico" && data.status === "idle" && (
          <button
            className={`sgp-btn ${isOffline || isMigrated ? "sgp-btn-warning" : "sgp-btn-primary"} ${startMigrationCountdown > 0 && !(isOffline || isMigrated) ? "sgp-btn-auto-countdown" : ""}`}
            onClick={() => handleStartMigration(true)}
          >
            {isOffline ? (
              <>⚠️ Offline (Continuar?)</>
            ) : isMigrated ? (
              <>⚠️ Já Migrado (Continuar?)</>
            ) : startMigrationCountdown > 0 ? (
              <>⚡ Iniciando Automático em {startMigrationCountdown}s...</>
            ) : (
              <>🚀 1. Iniciar Migração</>
            )}
          </button>
        )}

        {screen === "origem_servico" && data.status === "collecting" && (
          <>
            <DataPreview data={data} onUpdate={updateData} />
            <button
              className="sgp-btn sgp-btn-primary"
              onClick={handleConfirmGathered}
              title="Atalho: Alt + Enter"
            >
              🚀 1. Confirmar e Iniciar Automação
            </button>
            <div className="sgp-gather-feedback-text">
              Próximo passo: <b>1. Cancelar</b> e <b>2. Trocar Login</b> <br />
              (Serão feitos <b>AUTOMATICAMENTE</b> pela extensão)
            </div>
            <button
              className="sgp-btn sgp-btn-secondary sgp-btn-reset-sidebar"
              onClick={handleReset}
            >
              Recusar / Tentar Novamente
            </button>
          </>
        )}

        {screen === "origem_contrato_cancel" && (
          <div className="sgp-card sgp-card-highlight animate-fade">
            <div className="sgp-card-title">📌 CANCELAR CONTRATO</div>
            <button className="sgp-btn sgp-btn-primary" onClick={handleCancel}>
              🚀 Executar Cancelamento (Automático)
            </button>
          </div>
        )}

        {screen === "origem_onu_edit" && (
          <>
            <div className="sgp-card sgp-card-onu-edit animate-fade">
              <div className="sgp-card-title">⚡ PROCESSANDO EDIÇÃO</div>
              <div className="sgp-onu-edit-progress-list">
                {!(data.completedSteps || []).includes("edit_onu") ? (
                  <div className="sgp-onu-edit-progress-item">
                    <span className="sgp-spin">📡</span> Pegando informações...
                  </div>
                ) : (
                  <>
                    <div
                      className="sgp-onu-edit-progress-item success animate-fade"
                      style={{
                        animationDelay: "0.2s",
                        animationFillMode: "both",
                      }}
                    >
                      <span>✅</span> Informações coletadas!
                    </div>
                    <div
                      className="sgp-onu-edit-progress-item success animate-fade"
                      style={{
                        animationDelay: "0.8s",
                        animationFillMode: "both",
                      }}
                    >
                      <span>✅</span> Informações salvas!
                    </div>
                    <div
                      className="sgp-onu-edit-progress-item waiting animate-fade"
                      style={{
                        animationDelay: "1.4s",
                        animationFillMode: "both",
                      }}
                    >
                      <span className="sgp-spin">⏳</span> Retornando...
                    </div>
                  </>
                )}
              </div>

              <button
                className="sgp-btn sgp-btn-secondary sgp-btn-cancel-return"
                onClick={() =>
                  (window.location.href = `http://201.158.20.35:8000/admin/servicos/internet/${data.servicoIdOrigem}/`)
                }
              >
                ⬅ Cancelar e Voltar
              </button>
            </div>
          </>
        )}

        {screen === "origem_login_change" && (
          <div className="sgp-card sgp-card-highlight animate-fade">
            <div className="sgp-card-title">📌 ALTERAR LOGIN</div>
            <button
              className="sgp-btn sgp-btn-primary"
              onClick={handleChangeLogin}
            >
              🚀 Executar Troca de Login (Automático)
            </button>
          </div>
        )}

        {screen === "destino_auth_onu" && (
          <div className="sgp-flex-col-gap-8">
            <div className="sgp-mb-8">
              <DataPreview data={data} onUpdate={updateData} />
            </div>

            {!(data.completedSteps || []).includes("auth_onu") &&
              ((window as unknown as Record<string, boolean>)
                ._auth_fill_triggered ||
                provisionCountdown > 0) && (
                <button
                  disabled={provisionCountdown > 0}
                  className={`sgp-btn ${provisionCountdown > 0 ? "sgp-btn-secondary" : "sgp-btn-success"} sgp-btn-provision-confirm`}
                  title={
                    provisionCountdown > 0
                      ? "Aguarde o temporizador..."
                      : "Atalho: Alt + Enter"
                  }
                  style={{
                    cursor: provisionCountdown > 0 ? "not-allowed" : "pointer",
                    opacity: provisionCountdown > 0 ? 0.7 : 1,
                  }}
                  onClick={() => {
                    const btn = document.querySelector(
                      SELECTORS.destinoAuth.btnCadastrar
                    ) as HTMLElement;
                    if (btn) {
                      const completed = Array.from(
                        new Set([...(data.completedSteps || []), "auth_onu"])
                      ) as StepId[];
                      updateData({
                        completedSteps: completed,
                        status: "destino_provisionando",
                      });
                      btn.click();
                    } else {
                      toast.error("Botão Cadastrar não encontrado na página.");
                    }
                  }}
                >
                  {provisionCountdown > 0 ? (
                    <>⏳ Verifique os dados ({provisionCountdown}s)...</>
                  ) : (
                    <>🛠️ ✅ Confirmar Cadastro (Manual)</>
                  )}
                </button>
              )}

            {provisionCountdown === 0 && (
              <button
                className="sgp-btn sgp-btn-primary"
                onClick={() => {
                  if (isFullyAutomatic) {
                    handleProvision();
                  } else {
                    if (isProcessingRef.current) return;
                    // Força sincronia do ref de processamento
                    isProcessingRef.current = true;
                    sgp.fillAuthOnu(data, false).finally(() => {
                      isProcessingRef.current = false;
                    });
                  }
                }}
              >
                🚀 3. Auto-Preencher Formulário
              </button>
            )}
          </div>
        )}

        {screen === "destino_status_add" && data.status !== "idle" && (
          <div className="sgp-card sgp-card-highlight animate-fade">
            <div className="sgp-card-title">📌 ATIVAR NO .53</div>
            <button
              className="sgp-btn sgp-btn-primary"
              onClick={handleActivate}
            >
              🚀 Executar Ativação no Destino (Automático)
            </button>
          </div>
        )}

        {screen === "destino_ip_add" &&
          data.ip &&
          !(data.completedSteps || []).includes("set_fixed_ip") && (
            <div className="sgp-card sgp-card-highlight animate-fade">
              <div className="sgp-card-title">📌 IP FIXO</div>
              <button
                disabled={
                  isProcessing ||
                  undefined ||
                  (data.completedSteps || []).includes("set_fixed_ip")
                }
                className="sgp-btn sgp-btn-primary"
                onClick={handleSetFixedIp}
              >
                {(data.completedSteps || []).includes("set_fixed_ip")
                  ? "✅ IP Fixo Salvo!"
                  : isProcessing
                    ? "⏳ Salvando..."
                    : `🚀 Setar IP Fixo (${data.ip})`}
              </button>
            </div>
          )}

        {(screen === "destino_servico" || screen === "destino_servico_info") &&
          (data.completedSteps || []).includes("auth_onu") &&
          !(data.completedSteps || []).includes("check_online") && (
            <div className="sgp-card sgp-card-vigia animate-fade">
              <div className="sgp-card-title">🔍 VIGIA ONLINE</div>
              <div className="sgp-vigia-text">
                <div className="sgp-vigia-status-row">
                  <span className="sgp-spin">📡</span>{" "}
                  <b>Monitorando conexão...</b>
                </div>
                <p className="sgp-vigia-paragraph">
                  Aguardando o SGP detectar o cliente como{" "}
                  <b className="sgp-success">ATIVO</b> ou{" "}
                  <b className="sgp-success">EM USO</b> no destino.
                </p>
                <p className="sgp-vigia-hint">
                  💡 O botão de <b>Finalizar</b> aparecerá automaticamente assim
                  que o sinal for detectado.
                </p>
              </div>
            </div>
          )}

        {(data.completedSteps || []).includes("check_online") && (
          <div className="sgp-finish-section">
            {data.ip &&
              !(data.completedSteps || []).includes("set_fixed_ip") && (
                <div className="sgp-card sgp-card-ip-alert animate-fade">
                  <div className="sgp-card-title">⚠️ IP FIXO DETECTADO</div>
                  <div className="sgp-ip-alert-desc">
                    O cliente possui o IP fixo:{" "}
                    <b style={{ color: "#fff" }}>{data.ip}</b>. <br />
                    Não esqueça de vinculá-lo no destino!
                  </div>
                  <button
                    className="sgp-btn sgp-btn-alert-pulse"
                    onClick={() => {
                      const hasField = document.querySelector(
                        SELECTORS.destinoIp.ip
                      );
                      if (hasField) {
                        handleSetFixedIp();
                      } else {
                        const url = `http://201.158.20.53:8000/admin/servicos/internet/${data.servicoIdDestino}/?tab=0`;
                        window.location.href = url;
                      }
                    }}
                  >
                    🌐 Adicionar IP Fixo no .53
                  </button>
                </div>
              )}

            <button
              className="sgp-btn sgp-btn-success sgp-finish-pulse sgp-btn-large"
              onClick={() => handleFinishAndReset(true)}
            >
              ✨ Finalizar Migração ✨
            </button>
          </div>
        )}

        {/* --- Card Ações no .35 --- */}
        {(data.status === "confirming" ||
          data.status === "origem_cancelando" ||
          data.status === "origem_login" ||
          data.status === "origem_editando_onu" ||
          data.status === "origem_descadastrando" ||
          data.status === "destino_ready") &&
          screen === "origem_servico" && (
            <div className="sgp-card sgp-action-card-origem animate-fade">
              <div className="sgp-card-title sgp-section-header-origem">
                🛠️ AÇÕES NO .35
              </div>

              <div className="sgp-flex-col-gap-8">
                {!(data.completedSteps || []).includes("cancel_contract") && (
                  <button
                    disabled={isProcessing || undefined}
                    className="sgp-btn sgp-btn-secondary"
                    onClick={handleGoToCancel}
                  >
                    🚀 1. Ir para Cancelar (Auto)
                  </button>
                )}

                {(data.completedSteps || []).includes("cancel_contract") &&
                  !(data.completedSteps || []).includes("change_login") && (
                    <button
                      disabled={isProcessing || undefined}
                      className="sgp-btn sgp-btn-secondary"
                      onClick={handleGoToChangeLogin}
                    >
                      🚀 2. Ir para Alterar Login (Auto)
                    </button>
                  )}

                {(data.completedSteps || []).includes("change_login") &&
                  !(data.completedSteps || []).includes("edit_onu") &&
                  screen === "origem_servico" &&
                  !(
                    data.serial &&
                    ((data.serial || "")
                      .trim()
                      .toUpperCase()
                      .startsWith("FHTT") ||
                      (data.serial || "")
                        .trim()
                        .toUpperCase()
                        .startsWith("NBEL"))
                  ) && (
                    <button
                      onClick={() => sgp.goToEditOnu()}
                      className="sgp-btn sgp-btn-secondary"
                    >
                      🛠️ 3. Ir para Editar ONU (Manual)
                    </button>
                  )}

                {(data.completedSteps || []).includes("change_login") &&
                  ((data.completedSteps || []).includes("edit_onu") ||
                    (data.serial &&
                      ((data.serial || "")
                        .trim()
                        .toUpperCase()
                        .startsWith("FHTT") ||
                        (data.serial || "")
                          .trim()
                          .toUpperCase()
                          .startsWith("NBEL")))) &&
                  !(data.completedSteps || []).includes("deauth_onu") && (
                    <button
                      className="sgp-btn sgp-btn-danger"
                      onClick={handleDeauth}
                    >
                      💀 4. Descadastrar ONU (Manual)
                    </button>
                  )}

                {(data.completedSteps || []).includes("deauth_onu") && (
                  <div className="sgp-flex-col-gap-8">
                    <button
                      className="sgp-btn sgp-btn-success"
                      onClick={() => handleOpenDestinoSearch(true, false)}
                    >
                      🚀 2. Abrir Cadastro no .53
                    </button>

                    {queue && queueIndex < queue.length - 1 && (
                      <button
                        className="sgp-btn sgp-btn-primary"
                        onClick={handleNextInQueue}
                      >
                        ⏩ Ir para o Próximo ({queue[queueIndex + 1]})
                      </button>
                    )}

                    <button
                      className="sgp-btn sgp-btn-secondary sgp-btn-queue-reset"
                      onClick={handleReset}
                    >
                      🧹 Nova Migração (Limpar Tudo)
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

        {/* --- Card Ações no .53 --- */}
        {(screen === "destino_servico" ||
          screen === "destino_servico_info" ||
          screen === "destino_ip_add" ||
          screen === "destino_cliente" ||
          screen === "destino_cliente_list" ||
          screen === "destino_fttx" ||
          screen === "destino_onu_tl1") &&
          !(data.completedSteps || []).includes("check_online") && (
            <div className="sgp-card sgp-action-card-destino animate-fade">
              <div className="sgp-card-title sgp-section-header-destino">
                🚀 AÇÕES NO .53
              </div>

              <div className="sgp-flex-col-gap-8">
                {!(data.completedSteps || []).includes(
                  "find_client_destino"
                ) && (
                  <button
                    className="sgp-btn sgp-btn-primary"
                    onClick={() => {
                      const newSteps = Array.from(
                        new Set([
                          ...(data.completedSteps || []),
                          "find_client_destino",
                        ])
                      ) as StepId[];
                      updateData({ completedSteps: newSteps });
                      toast.success("Cliente marcado como encontrado!");
                    }}
                  >
                    🛠️ 1. Confirmar: Cliente Encontrado (.53)
                  </button>
                )}
                {!(data.completedSteps || []).includes("activate_client") && (
                  <button
                    className="sgp-btn sgp-btn-primary"
                    onClick={() => {
                      updateData({ status: "destino_ativando" });
                      const btn = document.querySelector(
                        'a[href*="/status/add/"]'
                      );
                      if (btn) (btn as HTMLElement).click();
                      else
                        toast.error("Botão de Status (Ativar) não encontrado.");
                    }}
                  >
                    🛠️ 1. Ir para Ativar Cliente (Manual)
                  </button>
                )}

                {(data.completedSteps || []).includes("activate_client") &&
                  data.ip &&
                  !(data.completedSteps || []).includes("set_fixed_ip") && (
                    <button
                      className="sgp-btn sgp-btn-alert-pulse"
                      onClick={() => {
                        const hasField = document.querySelector(
                          SELECTORS.destinoIp.ip
                        );
                        if (hasField) {
                          handleSetFixedIp();
                        } else {
                          const url = `http://201.158.20.53:8000/admin/servicos/internet/${data.servicoIdDestino}/?tab=0`;
                          window.location.href = url;
                        }
                      }}
                    >
                      🌐 2. Setar IP Fixo ({data.ip})
                    </button>
                  )}

                {window.location.host.includes("53") &&
                  (currentServiceStatus === "inativo" ||
                    currentServiceStatus === "desativado") && (
                    <div className="sgp-alert sgp-alert-error animate-pulse sgp-mb-12">
                      ❌ CLIENTE INATIVO NO .53
                      <br />
                      Ative o cliente antes de provisionar.
                    </div>
                  )}

                {(data.completedSteps || []).includes("activate_client") &&
                  !(data.completedSteps || []).includes("auth_onu") && (
                    <button
                      disabled={
                        isSearchingOnu ||
                        (window.location.host.includes("53") &&
                          (currentServiceStatus === "inativo" ||
                            currentServiceStatus === "desativado"))
                      }
                      className={`sgp-btn sgp-btn-primary ${isSearchingOnu ? "sgp-btn-loading" : ""}`}
                      onClick={handleSearchOnu}
                    >
                      {isSearchingOnu ? (
                        <>
                          <span className="sgp-spin">⚙️</span> Buscando
                          OLT/Serial...
                        </>
                      ) : (
                        <>
                          🛠️ {data.ip ? "3" : "2"}. Buscar OLT e Serial (Manual)
                        </>
                      )}
                    </button>
                  )}

                {(!tl1Done || screen === "destino_onu_tl1") &&
                  ((data.completedSteps || []).includes("auth_onu") ||
                    screen === "destino_fttx" ||
                    screen === "destino_onu_tl1") &&
                  (!isSensitiveModel || (isFHTT && !skipResetOnu)) && (
                    <>
                      {screen !== "destino_fttx" &&
                        screen !== "destino_onu_tl1" && (
                          <button
                            className="sgp-btn sgp-btn-success"
                            onClick={() => {
                              const tabLink = document.querySelector(
                                'a[href*="/detail/"]'
                              ) as HTMLElement;
                              if (tabLink) {
                                tabLink.setAttribute("target", "_self");
                                tabLink.click();
                              } else
                                toast.error(
                                  "Aba FTTx Detalhes não encontrada."
                                );
                            }}
                          >
                            🚀 {data.ip ? "4" : "3"}. Ir para FTTx Detalhes
                            (Reset/Potência)
                          </button>
                        )}

                      {screen === "destino_fttx" && (
                        <button
                          disabled={
                            (!hasOpticsData && !tl1Done) || isNavigatingToTl1
                          }
                          className={`sgp-btn ${hasOpticsData || tl1Done ? "sgp-btn-success" : "sgp-btn-secondary"} ${isNavigatingToTl1 ? "sgp-btn-loading" : ""}`}
                          style={{
                            opacity: hasOpticsData || tl1Done ? 1 : 0.7,
                          }}
                          onClick={() => {
                            if (isFHTT) {
                              const resetBtn = document.querySelector(
                                SELECTORS.resetOnu.btnReset
                              ) as HTMLElement;
                              if (resetBtn) {
                                console.log("[Sidebar] Resetando ONU FHTT...");
                                setIsNavigatingToTl1(true);
                                resetBtn.setAttribute("target", "_self");
                                resetBtn.click();
                              } else {
                                toast.error("Botão Reset ONU não encontrado.");
                              }
                            } else {
                              const tl1Btn = document.querySelector(
                                'a[href*="/tl1/cmd/"]'
                              ) as HTMLElement;
                              if (tl1Btn) {
                                console.log(
                                  "[Sidebar] Indo para o terminal TL1..."
                                );
                                setIsNavigatingToTl1(true);
                                tl1Btn.setAttribute("target", "_self");
                                tl1Btn.click();
                              } else {
                                toast.error(
                                  "Botão do Terminal TL1 não encontrado."
                                );
                              }
                            }
                          }}
                        >
                          {isNavigatingToTl1 ? (
                            <>
                              <span className="sgp-spin">⚙️</span>{" "}
                              {isFHTT
                                ? "Resetando ONU..."
                                : "Abrindo Terminal..."}
                            </>
                          ) : hasOpticsData || tl1Done ? (
                            isFHTT ? (
                              "🚀 4. Resetar ONU (FHTT)"
                            ) : (
                              "🚀 4. Ir para Terminal TL1"
                            )
                          ) : (
                            "⏳ 4. Aguardando Potência..."
                          )}
                        </button>
                      )}

                      {screen === "destino_fttx" &&
                        !hasOpticsData &&
                        !tl1Done && (
                          <button
                            disabled={refreshCountdown > 0}
                            className={`sgp-btn ${refreshCountdown > 0 ? "sgp-btn-secondary" : "sgp-btn-refresh-page"}`}
                            style={{
                              opacity: refreshCountdown > 0 ? 0.5 : 0.8,
                              cursor:
                                refreshCountdown > 0
                                  ? "not-allowed"
                                  : "pointer",
                            }}
                            onClick={() => {
                              window.location.reload();
                            }}
                          >
                            {refreshCountdown > 0
                              ? `⏳ Aguardando p/ Recarregar (${refreshCountdown}s)`
                              : "🔄 Recarregar Página"}
                          </button>
                        )}

                      {screen === "destino_onu_tl1" && (
                        <div className="sgp-flex-col-gap-8">
                          {hasOpticsData && (
                            <div
                              className={`sgp-feedback-banner ${hasTerminalError ? "sgp-feedback-error" : "sgp-feedback-success"}`}
                            >
                              {hasTerminalError ? (
                                <>
                                  ⚠️ Parece que não funcionou (Erro detectado)
                                  EM FASE DE TESTES
                                </>
                              ) : (
                                <>
                                  ✅ Parece que tá tudo OK (Comando processado)
                                  EM FASE DE TESTES
                                </>
                              )}
                            </div>
                          )}

                          {!hasOpticsData && (
                            <div className="sgp-terminal-waiting-banner">
                              ⏳ Aguardando retorno do terminal...
                            </div>
                          )}

                          <button
                            className="sgp-btn sgp-btn-success sgp-btn-medium"
                            onClick={async () => {
                              // Marca o passo tl1 como concluído antes de navegar
                              if (
                                !(data.completedSteps || []).includes("tl1")
                              ) {
                                const newSteps = Array.from(
                                  new Set([
                                    ...(data.completedSteps || []),
                                    "tl1" as StepId,
                                  ])
                                ) as StepId[];
                                await updateData({ completedSteps: newSteps });
                              }
                              const serviceId = data.servicoIdDestino;
                              if (serviceId)
                                window.location.href = `http://201.158.20.53:8000/admin/servicos/internet/${serviceId}/?tab=1`;
                              else window.history.back();
                            }}
                          >
                            ✅ TL1 Enviado / Voltar p/ Contrato
                          </button>

                          <button
                            className="sgp-btn sgp-btn-error"
                            onClick={() => {
                              const btnPrincipal =
                                document.querySelector(
                                  'button[type="submit"]'
                                ) ||
                                document.querySelector(
                                  'input[type="submit"]'
                                ) ||
                                Array.from(
                                  document.querySelectorAll("button, a.button")
                                ).find(
                                  (el) =>
                                    el.textContent
                                      ?.toLowerCase()
                                      .includes("consultar") ||
                                    el.textContent
                                      ?.toLowerCase()
                                      .includes("enviar") ||
                                    el.textContent
                                      ?.toLowerCase()
                                      .includes("executar")
                                );

                              if (btnPrincipal) {
                                toast.info("Enviando comando TL1...");
                                (btnPrincipal as HTMLElement).click();
                              } else {
                                toast.info("Atualizando página do terminal...");
                                window.location.reload();
                              }
                            }}
                          >
                            🔄 5. Tentar Novamente / Atualizar Terminal
                          </button>
                        </div>
                      )}
                    </>
                  )}
              </div>
            </div>
          )}

        {!(data.completedSteps || []).includes("check_online") &&
          data.status !== "idle" &&
          !window.location.host.includes("53") && (
            <button
              className="sgp-btn sgp-btn-secondary sgp-btn-emergency-reset"
              onClick={handleReset}
            >
              Reiniciar / Limpar tudo
            </button>
          )}
      </div>

      {/* FILA DE MIGRAÇÃO EM LOTE (Exibida no rodapé caso estejamos migrando ativamente em fluxo de lote) */}
      {data.status !== "idle" && queue && queue.length > 0 && (
        <div
          style={{
            marginTop: "24px",
            borderTop: "1px solid var(--sgp-border)",
            paddingTop: "16px",
          }}
        >
          <SharedQueuePanel
            titleLabel="FILA DE MIGRAÇÃO EM LOTE"
            queue={queue}
            queueIndex={queueIndex}
            queueStatuses={queueStatuses}
            queueTabAssignments={queueTabAssignments}
            showQueueStatus={showQueueStatus}
            setShowQueueStatus={setShowQueueStatus}
            setShowQueueModal={setShowQueueModal}
            handleClearQueue={handleClearQueue}
            handleNextInQueue={handleNextInQueue}
            onPlayQueueItem={handlePlayQueueItem}
            queueLogins={queueLogins}
          />
        </div>
      )}
    </>
  );
};
