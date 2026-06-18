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
import type { MigrationData, StepId } from "../../types/migration";
import {
  StepList,
  DataPreview,
  ContractSearch,
  SharedQueuePanel,
} from "../../content/components";
import { getModelFlags, buildSteps, getCurrentStep } from "./utils/stepConfig";
import type { SGPScreen } from "../../lib/detect";
import {
  MigrationHeader,
  StatusDebugPanel,
  OrigemServicoCards,
  DestinoAuthCard,
  FinishSection,
  DestinoServicoCards,
} from "./components";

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
}) => {
  const { isFHTT, isSensitiveModel } = getModelFlags(data.serial || "");
  const steps = buildSteps(data);
  const currentStep = getCurrentStep(
    steps,
    data.completedSteps || [],
    screen as SGPScreen,
    data
  );
  const isDestino = window.location.host.includes("53");
  const tl1Done = (data.completedSteps || []).includes("tl1");
  const handlePlayQueueItem = React.useCallback(
    async (currentId: string) => {
      // Desativa o modo automático para evitar loops de auto-skip e permitir inspeção manual
      await storage.setUiSettings({ isFullyAutomatic: false });

      const globalQ = await storage.getGlobalQueue();
      if (globalQ) {
        const idx = globalQ.queue.indexOf(currentId);
        if (idx !== -1) {
          await storage.setGlobalQueue(
            globalQ.queue,
            idx,
            globalQ.statuses,
            globalQ.tabAssignments,
            globalQ.contractToTaskMap
          );
        }
      }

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
        <MigrationHeader
          setWorkMode={setWorkMode}
          screen={screen}
          data={data}
          count={count}
          stats={stats}
          showHistory={showHistory}
          setShowHistory={setShowHistory}
          history={history}
          handleDecrement={handleDecrement}
          handleIncrement={handleIncrement}
          handleResetCount={handleResetCount}
          showWorkPace={showWorkPace}
        />

        <StatusDebugPanel
          isStatusVisible={isStatusVisible}
          data={data}
          screen={screen}
          steps={steps}
          currentStep={currentStep}
        />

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
        <OrigemServicoCards
          screen={screen}
          data={data}
          updateData={updateData}
          isProcessing={isProcessing}
          isOffline={isOffline}
          isMigrated={isMigrated}
          startMigrationCountdown={startMigrationCountdown}
          handleStartMigration={handleStartMigration}
          handleConfirmGathered={handleConfirmGathered}
          handleReset={handleReset}
        />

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
          <DestinoAuthCard
            data={data}
            updateData={updateData}
            provisionCountdown={provisionCountdown}
            isFullyAutomatic={isFullyAutomatic}
            isProcessingRef={isProcessingRef}
            handleProvision={handleProvision}
          />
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

        <FinishSection
          data={data}
          handleSetFixedIp={handleSetFixedIp}
          handleFinishAndReset={handleFinishAndReset}
        />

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

        <DestinoServicoCards
          screen={screen}
          data={data}
          updateData={updateData}
          isProcessing={isProcessing}
          isSearchingOnu={isSearchingOnu}
          isNavigatingToTl1={isNavigatingToTl1}
          setIsNavigatingToTl1={setIsNavigatingToTl1}
          refreshCountdown={refreshCountdown}
          hasOpticsData={hasOpticsData}
          hasTerminalError={hasTerminalError}
          currentServiceStatus={currentServiceStatus}
          isSensitiveModel={isSensitiveModel}
          isFHTT={isFHTT}
          skipResetOnu={skipResetOnu}
          tl1Done={tl1Done}
          handleSetFixedIp={handleSetFixedIp}
          handleSearchOnu={handleSearchOnu}
        />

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
