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
 * SUBCOMPONENTES:
 * - MigrationCounterCard: Card do contador de migrações + histórico
 * - OrigemActionsPanel: Ações no servidor de origem (.35)
 * - DestinoActionsPanel: Ações no servidor de destino (.53)
 */

import React from 'react';
import { storage, type MigrationHistoryItem } from '../../lib/storage';
import { INITIAL_DATA } from '../../lib/constants';
import { sgp } from '../../lib/sgp';
import { detectScreen } from '../../lib/detect';
import type { MigrationData, StepId } from '../../types/migration';
import { StepList, DataPreview, WorkPace, ContractSearch, SharedQueuePanel } from '../../content/components';
import {
  MigrationCounterCard,
  OrigemActionsPanel,
  DestinoActionsPanel,
} from './components';

interface MigrationModuleProps {
  setWorkMode: (mode: 'menu' | 'migration' | 'comodato') => void;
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
  isOffline: boolean;
  isMigrated: boolean;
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

export const MigrationModule: React.FC<MigrationModuleProps> = (props) => {
  const {
    setWorkMode, screen, data, updateData, count, stats, showHistory, setShowHistory,
    history, queue, queueIndex, queueStatuses, queueTabAssignments, showQueueStatus,
    setShowQueueStatus, showWorkPace, isStatusVisible, isOffline, isMigrated,
    startMigrationCountdown, provisionCountdown, showDataPreview, isProcessing,
    hasSignal, isNavigatingToTl1, setIsNavigatingToTl1, refreshCountdown,
    hasOpticsData, hasTerminalError, isSearchingOnu, isFullyAutomatic,
    currentServiceStatus, isStepsVisible, setIsStepsVisible, setShowQueueModal,
    skipResetOnu, handleDecrement, handleIncrement, handleResetCount, handleNextInQueue,
    handleClearQueue, handleToggleStep, handleStartMigration, handleConfirmGathered,
    handleReset, handleGoToCancel, handleGoToChangeLogin, handleDeauth,
    handleOpenDestinoSearch, handleCancel, handleChangeLogin, handleSetFixedIp,
    handleSearchOnu, handleProvision, handleActivate, handleFinishAndReset,
  } = props;

  // ── Mapeamento dinâmico de passos (Alcatel vs FHTT vs NBEL) ───────────────
  const isFHTT = (data.serial || '').toUpperCase().startsWith('FHTT');
  const isNBEL = (data.serial || '').toUpperCase().startsWith('NBEL');
  const isSensitiveModel = isFHTT || isNBEL;

  const steps: { id: StepId; label: string }[] = [
    { id: 'collect', label: 'Coleta de dados' },
    { id: 'cancel_contract', label: 'Cancelar contrato no .35' },
    { id: 'change_login', label: 'Alterar login no .35' },
    ...(!isSensitiveModel ? [{ id: 'edit_onu' as StepId, label: 'Editar ONU no .35' }] : []),
    { id: 'deauth_onu', label: 'Descadastrar ONU no .35' },
    { id: 'find_client_destino', label: 'Encontrar cliente no .53' },
    { id: 'activate_client', label: 'Ativar o cliente no .53' },
    ...(data.ip ? [{ id: 'set_fixed_ip' as StepId, label: 'Setar IP Fixo no .53' }] : []),
    { id: 'auth_onu', label: 'Provisionar no .53' },
    { id: 'tl1', label: isFHTT ? 'Resetar ONU (FHTT)' : (isNBEL ? 'Pular TL1 (NBEL)' : 'Comando TL1 (Alcatel)') },
    { id: 'check_online', label: 'Verificar Conexão (Online)' },
  ];

  const isDestino = window.location.host.includes('53');
  const completed = data.completedSteps || [];

  // ── Etapa atual dinâmica ──────────────────────────────────────────────────
  let currentStep = steps.find(s => !completed.includes(s.id))?.id;
  if (screen === 'destino_onu_tl1') currentStep = 'tl1';
  if (screen === 'destino_status_add') currentStep = 'activate_client';
  if (screen === 'origem_contrato_cancel') currentStep = 'cancel_contract';
  if (screen === 'origem_login_change') currentStep = 'change_login';
  if (screen === 'origem_onu_edit') currentStep = 'edit_onu';
  if (screen === 'destino_fttx') currentStep = 'tl1';
  if (screen === 'destino_ip_add' && data.ip && !completed.includes('set_fixed_ip')) currentStep = 'set_fixed_ip';
  if (isDestino && currentStep && (currentStep.toString().includes('origem_') ||
    currentStep === 'cancel_contract' || currentStep === 'change_login' ||
    currentStep === 'edit_onu' || currentStep === 'deauth_onu')) {
    currentStep = steps.find(s => s.id.startsWith('find_client_') || s.id === 'activate_client' || s.id === 'auth_onu')?.id;
  }

  return (
    <>
      <div className="sgp-migration-module animate-fade">
        {/* Cabeçalho */}
        <div className="sgp-module-header">
          <span className="sgp-module-label">🚀 Módulo: Migração</span>
          {data.status === 'idle' && (
            <button
              className="sgp-btn sgp-btn-secondary sgp-btn-change-module"
              onClick={async () => {
                setWorkMode('menu');
                await storage.setUiSettings({ currentMode: 'menu' });
              }}
            >
              Mudar Módulo
            </button>
          )}
        </div>

        {/* Contador de Migrações */}
        {screen !== 'destino_auth_onu' && (
          <MigrationCounterCard
            count={count}
            stats={stats}
            showHistory={showHistory}
            history={history}
            onDecrement={handleDecrement}
            onIncrement={handleIncrement}
            onResetCount={handleResetCount}
            onToggleHistory={() => setShowHistory(!showHistory)}
          />
        )}

        {/* Ritmo de Trabalho */}
        {data.status === 'idle' && showWorkPace && <WorkPace currentCount={count} />}

        {/* Card de Status (Developer Mode) */}
        {isStatusVisible && (
          <div className="sgp-card animate-fade">
            <div className="sgp-card-title">Status: {(data.status || 'idle').toUpperCase()}</div>
            <div className="sgp-status-subtext">
              Tela detectada: <span className="sgp-accent-color">{detectScreen()}</span>
            </div>
          </div>
        )}

        {/* Idle: Salvaguarda de Host / Busca de Contrato */}
        {data.status === 'idle' && (
          isDestino ? (
            <div className="sgp-card sgp-card-waiting-start animate-fade sgp-card-destino-warning">
              <div className="sgp-card-title sgp-card-waiting-title sgp-text-error">⚠️ MÓDULO DE MIGRAÇÃO</div>
              <p className="sgp-card-waiting-desc">
                Você está no servidor de destino <b>SGP .53</b>.<br /><br />
                Para iniciar o fluxo de uma nova migração, por favor acesse o servidor de origem <b>SGP .35</b>,
                entre no <b>contrato de internet</b> do cliente e inicie a migração por lá.
              </p>
            </div>
          ) : (
            <div className="sgp-card sgp-card-waiting-start animate-fade">
              {(!queue || queue.length === 0) ? (
                <>
                  <div className="sgp-card-title sgp-card-waiting-title">🛰️ AGUARDANDO INÍCIO</div>
                  <p className="sgp-card-waiting-desc">
                    Para começar, <b>pesquise o cliente</b> no SGP .35, entre no <b>contrato de internet</b> dele
                    e clique no botão <b>Iniciar Migração</b> que aparecerá logo abaixo.
                  </p>
                </>
              ) : (
                <div className="sgp-queue-active-hint">
                  <span className="sgp-queue-active-label">🤖 MODO FILA EM LOTE ATIVO</span>
                  <span>Selecione um cliente na fila abaixo para iniciar.</span>
                </div>
              )}

              <div className="sgp-mt-12">
                <ContractSearch />
              </div>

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
                onPlayQueueItem={async (currentId) => {
                  isProcessing.current = true;
                  const safetyTimer = setTimeout(() => { isProcessing.current = false; }, 10000);
                  await updateData({ ...INITIAL_DATA, searchContractId: currentId });
                  clearTimeout(safetyTimer);
                  sgp.autoSearchContract(currentId);
                }}
              />
            </div>
          )
        )}

        {/* Card de migração ativa */}
        {data.status !== 'idle' && (
          <div className="sgp-card sgp-active-migration-card animate-fade">
            <div className="sgp-card-title">MIGRANDO AGORA:</div>
            <div className="sgp-flex-col-gap-4">
              <span className="sgp-active-login-val">{data.loginOriginal || '---'}</span>
              <div className="sgp-active-name-sub">👤 {data.nomeCliente || 'Cliente s/ nome'}</div>
            </div>
          </div>
        )}

        {/* Preview de dados */}
        {showDataPreview && data.status !== 'idle' &&
          !(screen === 'origem_servico' && data.status === 'collecting') &&
          screen !== 'destino_auth_onu' && (
            <div className="animate-fade sgp-mb-16">
              <DataPreview data={data} onUpdate={updateData} />
            </div>
          )}

        {/* Etapas */}
        <div className="sgp-sidebar-section-header" onClick={() => {
          const next = !isStepsVisible;
          setIsStepsVisible(next);
          storage.setUiSettings({ isStepsVisible: next });
        }}>
          <span>ETAPAS DA MIGRAÇÃO</span>
          <span>{isStepsVisible ? '▼' : '▲'}</span>
        </div>

        {isStepsVisible && (
          <StepList steps={steps} completedSteps={completed} currentStepId={currentStep} onToggleStep={handleToggleStep} />
        )}
      </div>

      {/* Ações da tela atual */}
      <div className="animate-fade sgp-mt-24">

        {/* Botão Iniciar Migração (origem_servico idle) */}
        {screen === 'origem_servico' && data.status === 'idle' && (
          <button
            className={`sgp-btn ${isOffline || isMigrated ? 'sgp-btn-warning' : 'sgp-btn-primary'} ${startMigrationCountdown > 0 && !(isOffline || isMigrated) ? 'sgp-btn-auto-countdown' : ''}`}
            onClick={() => handleStartMigration(true)}
          >
            {isOffline ? <>⚠️ Offline (Continuar?)</>
              : isMigrated ? <>⚠️ Já Migrado (Continuar?)</>
                : startMigrationCountdown > 0 ? <>⚡ Iniciando Automático em {startMigrationCountdown}s...</>
                  : <>🚀 1. Iniciar Migração</>}
          </button>
        )}

        {/* Coleta de dados (origem_servico collecting) */}
        {screen === 'origem_servico' && data.status === 'collecting' && (
          <>
            <DataPreview data={data} onUpdate={updateData} />
            <button className="sgp-btn sgp-btn-primary" onClick={handleConfirmGathered} title="Atalho: Alt + Enter">
              🚀 1. Confirmar e Iniciar Automação
            </button>
            <div className="sgp-gather-feedback-text">
              Próximo passo: <b>1. Cancelar</b> e <b>2. Trocar Login</b> <br />
              (Serão feitos <b>AUTOMATICAMENTE</b> pela extensão)
            </div>
            <button className="sgp-btn sgp-btn-secondary sgp-btn-reset-sidebar" onClick={handleReset}>
              Recusar / Tentar Novamente
            </button>
          </>
        )}

        {/* Ações de Origem */}
        <OrigemActionsPanel
          data={data}
          screen={screen}
          isProcessing={isProcessing}
          queue={queue}
          queueIndex={queueIndex}
          updateData={updateData}
          handleGoToCancel={handleGoToCancel}
          handleGoToChangeLogin={handleGoToChangeLogin}
          handleDeauth={handleDeauth}
          handleOpenDestinoSearch={handleOpenDestinoSearch}
          handleNextInQueue={handleNextInQueue}
          handleReset={handleReset}
          handleCancel={handleCancel}
          handleChangeLogin={handleChangeLogin}
        />

        {/* Ações de Destino */}
        <DestinoActionsPanel
          data={data}
          screen={screen}
          isProcessing={isProcessing}
          isSearchingOnu={isSearchingOnu}
          isFullyAutomatic={isFullyAutomatic}
          currentServiceStatus={currentServiceStatus}
          isNavigatingToTl1={isNavigatingToTl1}
          setIsNavigatingToTl1={setIsNavigatingToTl1}
          hasSignal={hasSignal}
          hasOpticsData={hasOpticsData}
          hasTerminalError={hasTerminalError}
          refreshCountdown={refreshCountdown}
          provisionCountdown={provisionCountdown}
          skipResetOnu={skipResetOnu}
          updateData={updateData}
          handleActivate={handleActivate}
          handleSetFixedIp={handleSetFixedIp}
          handleSearchOnu={handleSearchOnu}
          handleProvision={handleProvision}
          handleFinishAndReset={handleFinishAndReset}
        />

        {/* Reset de emergência */}
        {!completed.includes('check_online') && data.status !== 'idle' && !window.location.host.includes('53') && (
          <button className="sgp-btn sgp-btn-secondary sgp-btn-emergency-reset" onClick={handleReset}>
            Reiniciar / Limpar tudo
          </button>
        )}
      </div>

      {/* Fila em lote (modo ativo) */}
      {data.status !== 'idle' && queue && queue.length > 0 && (
        <div className="sgp-queue-footer">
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
            onPlayQueueItem={async (currentId) => {
              isProcessing.current = true;
              const safetyTimer = setTimeout(() => { isProcessing.current = false; }, 10000);
              await updateData({ ...INITIAL_DATA, searchContractId: currentId });
              clearTimeout(safetyTimer);
              sgp.autoSearchContract(currentId);
            }}
          />
        </div>
      )}
    </>
  );
};

export default MigrationModule;
