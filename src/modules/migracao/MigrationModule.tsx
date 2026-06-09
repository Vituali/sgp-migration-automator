/**
 * 🚀 NEXUS SGP - MÓDULO DE MIGRAÇÃO (MigrationModule.tsx)
 * 
 * Componente modular que contém a interface do usuário e as ações de
 * fluxo de trabalho para a migração de logins e ONUs do SGP .35 para o SGP .53.
 * 
 * DESIGN PRINCIPLE:
 * - Toda a lógica pesada de automação da DOM e Chrome Storage é consumida via Props
 *   delegadas do Sidebar.tsx/hooks.
 * - O componente é altamente componentizado, delegando a renderização para subcomponentes
 *   focados de forma a manter cada arquivo com menos de 300 linhas de código.
 */

import React from 'react';
import type { MigrationData, StepId } from '../../types/migration';
import { type MigrationHistoryItem, type WorkMode } from '../../lib/storage';
import { sgp } from '../../lib/sgp';
import { getServiceIssue } from '../../lib/domHelpers';
import { detectScreen } from '../../lib/detect';

import { MigrationHeaderPanel } from './components/MigrationHeaderPanel';
import { MigrationReportCard } from './components/MigrationReportCard';
import { MigrationQueueSearchPanel } from './components/MigrationQueueSearchPanel';
import { MigrationActivePanel } from './components/MigrationActivePanel';
import { OrigemActionPanel } from './components/OrigemActionPanel';
import { DestinoActionPanel } from './components/DestinoActionPanel';
import { SharedQueuePanel } from '../../content/components';

interface MigrationModuleProps {
  setWorkMode: (mode: WorkMode) => void;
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
  showWorkPace: boolean;
  isStatusVisible: boolean;
  startMigrationCountdown: number;
  provisionCountdown: number;
  showDataPreview: boolean;
  isProcessing: React.RefObject<boolean>;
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
  completedReportsCount?: number;
  handleCopyReport?: () => void;
  handleClearReports?: () => void;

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
  handleOpenDestinoSearch: (keepParams?: boolean, forceNewTab?: boolean) => void;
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
  showWorkPace,
  isStatusVisible,
  startMigrationCountdown,
  provisionCountdown,
  showDataPreview,
  isProcessing,
  hasSignal,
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
  completedReportsCount,
  handleCopyReport,
  handleClearReports,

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

  const serviceIssue = getServiceIssue(document);
  const isOffline = serviceIssue === 'offline';
  const isMigrated = serviceIssue === 'migrated';

  const isFHTT = (data.serial || "").toUpperCase().startsWith("FHTT");
  const isNBEL = (data.serial || "").toUpperCase().startsWith("NBEL");
  const isSensitiveModel = isFHTT || isNBEL;

  // Lista dinâmica de passos a serem exibidos no painel lateral
  const steps: { id: StepId; label: string }[] = [
    { id: "collect" as StepId, label: "Coleta de dados" },
    { id: "cancel_contract" as StepId, label: "Cancelar contrato no .35" },
    { id: "change_login" as StepId, label: "Alterar login no .35" },
    ...(!isSensitiveModel ? [{ id: "edit_onu" as StepId, label: "Editar ONU no .35" }] : []),
    { id: "deauth_onu" as StepId, label: "Descadastrar ONU no .35" },
    { id: "find_client_destino" as StepId, label: "Encontrar cliente no .53" },
    { id: "activate_client" as StepId, label: "Ativar o cliente no .53" },
    ...(data.ip ? [{ id: "set_fixed_ip" as StepId, label: "Setar IP Fixo no .53" }] : []),
    { id: "auth_onu" as StepId, label: "Provisionar no .53" },
    { id: "tl1" as StepId, label: isFHTT ? "Resetar ONU (FHTT)" : (isNBEL ? "Pular TL1 (NBEL)" : "Comando TL1 (Alcatel)") },
    { id: "check_online" as StepId, label: "Verificar Conexão (Online)" }
  ];

  const isDestino = window.location.host.includes("53");

  // Identifica dinamicamente a primeira etapa não concluída ou força a etapa ativa
  let currentStep = steps.find((s) => !(data.completedSteps || []).includes(s.id))?.id;

  if (screen === "destino_onu_tl1") currentStep = "tl1";
  if (screen === "destino_status_add") currentStep = "activate_client";
  if (screen === "origem_contrato_cancel") currentStep = "cancel_contract";
  if (screen === "origem_login_change") currentStep = "change_login";
  if (screen === "origem_onu_edit") currentStep = "edit_onu";
  if (screen === "destino_fttx") currentStep = "tl1";
  if (screen === "destino_ip_add" && data.ip && !(data.completedSteps || []).includes("set_fixed_ip")) currentStep = "set_fixed_ip";

  if (isDestino && currentStep && currentStep.toString().includes("origem_") ||
    (currentStep === "cancel_contract" || currentStep === "change_login" || currentStep === "edit_onu" || currentStep === "deauth_onu")) {
    currentStep = steps.find(s => s.id.startsWith("find_client_") || s.id === "activate_client" || s.id === "auth_onu")?.id;
  }

  const handlePlayQueueItem = async (currentId: string) => {
    await updateData({ ...INITIAL_DATA, searchContractId: currentId });
    sgp.autoSearchContract(currentId);
  };

  return (
    <>
      <div className="sgp-migration-module animate-fade">
        <MigrationHeaderPanel
          setWorkMode={setWorkMode}
          status={data.status}
          count={count}
          stats={stats}
          showHistory={showHistory}
          setShowHistory={setShowHistory}
          history={history}
          showWorkPace={showWorkPace}
          handleDecrement={handleDecrement}
          handleIncrement={handleIncrement}
          handleResetCount={handleResetCount}
          screen={screen}
        />

        {isStatusVisible && (
          <div className="sgp-card animate-fade">
            <div className="sgp-card-title">Status: {(data.status || 'idle').toUpperCase()}</div>
            <div className="sgp-status-subtext">
              Tela detectada: <span className="sgp-accent-color">{detectScreen()}</span>
            </div>
          </div>
        )}

        <MigrationReportCard
          completedReportsCount={completedReportsCount}
          handleCopyReport={handleCopyReport}
          handleClearReports={handleClearReports}
        />

        {data.status === 'idle' && (
          <MigrationQueueSearchPanel
            isDestino={isDestino}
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
          />
        )}

        <MigrationActivePanel
          data={data}
          screen={screen}
          updateData={updateData}
          showDataPreview={showDataPreview}
          isStepsVisible={isStepsVisible}
          setIsStepsVisible={setIsStepsVisible}
          steps={steps}
          currentStep={currentStep}
          handleToggleStep={handleToggleStep}
        />
      </div>

      <div className="animate-fade sgp-mt-24">
        <OrigemActionPanel
          screen={screen}
          data={data}
          isProcessing={isProcessing}
          startMigrationCountdown={startMigrationCountdown}
          queue={queue}
          queueIndex={queueIndex}
          updateData={updateData}
          handleStartMigration={handleStartMigration}
          handleConfirmGathered={handleConfirmGathered}
          handleReset={handleReset}
          handleGoToCancel={handleGoToCancel}
          handleGoToChangeLogin={handleGoToChangeLogin}
          handleDeauth={handleDeauth}
          handleOpenDestinoSearch={handleOpenDestinoSearch}
          handleNextInQueue={handleNextInQueue}
          handleCancel={handleCancel}
          handleChangeLogin={handleChangeLogin}
          isOffline={isOffline}
          isMigrated={isMigrated}
          isSensitiveModel={isSensitiveModel}
        />

        <DestinoActionPanel
          screen={screen}
          data={data}
          isProcessing={isProcessing}
          updateData={updateData}
          handleSetFixedIp={handleSetFixedIp}
          currentServiceStatus={currentServiceStatus}
          isSearchingOnu={isSearchingOnu}
          handleSearchOnu={handleSearchOnu}
          isSensitiveModel={isSensitiveModel}
          isFHTT={isFHTT}
          skipResetOnu={skipResetOnu}
          hasSignal={hasSignal}
          isNavigatingToTl1={isNavigatingToTl1}
          setIsNavigatingToTl1={setIsNavigatingToTl1}
          refreshCountdown={refreshCountdown}
          hasOpticsData={hasOpticsData}
          hasTerminalError={hasTerminalError}
          isFullyAutomatic={isFullyAutomatic}
          handleProvision={handleProvision}
          handleActivate={handleActivate}
          handleFinishAndReset={handleFinishAndReset}
          handleReset={handleReset}
          provisionCountdown={provisionCountdown}
        />

        {data.status !== 'idle' && queue && queue.length > 0 && (
          <div style={{ marginTop: '24px', borderTop: '1px solid var(--sgp-border)', paddingTop: '16px' }}>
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
            />
          </div>
        )}
      </div>
    </>
  );
};

export default MigrationModule;
