import React from 'react';
import type { MigrationData } from '../../../types/migration';
import { findContractLink } from '../../../lib/domHelpers';
import { sgp } from '../../../lib/sgp';
import { DataPreview } from '../../../content/components';

interface OrigemActionPanelProps {
  screen: string;
  data: MigrationData;
  isProcessing: React.RefObject<boolean>;
  startMigrationCountdown: number;
  queue: string[];
  queueIndex: number;
  updateData: (updates: Partial<MigrationData>) => void;
  handleStartMigration: (bypass?: boolean) => void;
  handleConfirmGathered: () => void;
  handleReset: () => void;
  handleGoToCancel: () => void;
  handleGoToChangeLogin: () => void;
  handleDeauth: () => void;
  handleOpenDestinoSearch: (keepParams?: boolean, forceNewTab?: boolean) => void;
  handleNextInQueue: () => void;
  handleCancel: () => void;
  handleChangeLogin: () => void;
  isOffline: boolean;
  isMigrated: boolean;
  isSensitiveModel: boolean;
}

export const OrigemActionPanel: React.FC<OrigemActionPanelProps> = ({
  screen,
  data,
  isProcessing,
  startMigrationCountdown,
  queue,
  queueIndex,
  updateData,
  handleStartMigration,
  handleConfirmGathered,
  handleReset,
  handleGoToCancel,
  handleGoToChangeLogin,
  handleDeauth,
  handleOpenDestinoSearch,
  handleNextInQueue,
  handleCancel,
  handleChangeLogin,
  isOffline,
  isMigrated,
  isSensitiveModel,
}) => {
  // Se estiver no destino, não mostramos painel de ações do .35
  if (window.location.host.includes("53")) return null;

  return (
    <>
      {screen === "origem_cliente" && data.status !== "idle" && (
        <div className="sgp-card sgp-card-action-in-progress animate-fade">
          <div className="sgp-card-title">AÇÃO EM ANDAMENTO</div>
          <button
            disabled={isProcessing.current || undefined}
            className="sgp-btn sgp-btn-primary"
            onClick={() => {
              const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]')) as HTMLElement[];
              const targetLink = findContractLink(links, data);
              if (targetLink) targetLink.click();
              else alert("Nenhum contrato de internet encontrado.");
            }}
          >
            {isProcessing.current ? (
              <><span className="sgp-spin">⚙️</span> Localizando e entrando...</>
            ) : (
              <>🚀 1. Entrar no Contrato (Internet) (Auto)</>
            )}
          </button>
        </div>
      )}

      {screen === "origem_servico" && data.status === "idle" && (
        <button
          className={`sgp-btn ${isOffline || isMigrated ? 'sgp-btn-warning' : 'sgp-btn-primary'} ${startMigrationCountdown > 0 && !(isOffline || isMigrated) ? 'sgp-btn-auto-countdown' : ''}`}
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
          <button className="sgp-btn sgp-btn-primary" onClick={handleConfirmGathered} title="Atalho: Alt + Enter">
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

      {(data.status === "confirming" || data.status === "origem_cancelando" || data.status === "origem_login" || data.status === "origem_editando_onu" || data.status === "origem_descadastrando" || data.status === "destino_ready") && (
        <div className="sgp-card sgp-action-card-origem">
          <div className="sgp-card-title">AÇÕES NO .35</div>

          <div className="sgp-flex-col-gap-8">
            {!(data.completedSteps || []).includes("cancel_contract") && (
              <button
                disabled={screen === "origem_contrato_cancel" || (isProcessing.current || undefined)}
                className="sgp-btn sgp-btn-secondary"
                onClick={handleGoToCancel}
              >
                {screen === "origem_contrato_cancel" ? "⏳ Preenchendo Cancelamento..." : "🚀 1. Ir para Cancelar (Auto)"}
              </button>
            )}

            {(data.completedSteps || []).includes("cancel_contract") && !(data.completedSteps || []).includes("change_login") && (
              <button
                disabled={screen === "origem_login_change" || (isProcessing.current || undefined)}
                className="sgp-btn sgp-btn-secondary"
                onClick={handleGoToChangeLogin}
              >
                {screen === "origem_login_change" ? "⏳ Preenchendo Login..." : "🚀 2. Ir para Alterar Login (Auto)"}
              </button>
            )}

            {(data.completedSteps || []).includes("change_login") && !(data.completedSteps || []).includes("edit_onu") && screen === "origem_servico" && !isSensitiveModel && (
              <button onClick={() => sgp.goToEditOnu()} className="sgp-btn sgp-btn-secondary">
                🛠️ 3. Ir para Editar ONU (Manual)
              </button>
            )}

            {(data.completedSteps || []).includes("change_login") &&
              ((data.completedSteps || []).includes("edit_onu") || isSensitiveModel) &&
              !(data.completedSteps || []).includes("deauth_onu") && (
                <button className="sgp-btn sgp-btn-danger" onClick={handleDeauth}>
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

      {screen === "origem_contrato_cancel" && (
        <div className="sgp-card sgp-card-highlight animate-fade">
          <div className="sgp-card-title">AÇÃO EM ANDAMENTO</div>
          <button className="sgp-btn sgp-btn-primary" onClick={handleCancel}>
            🚀 Executar Cancelamento (Automático)
          </button>
        </div>
      )}

      {screen === "origem_onu_edit" && (
        <div className="sgp-card sgp-card-onu-edit animate-fade">
          <div className="sgp-card-title">⚡ PROCESSANDO EDIÇÃO</div>
          <div className="sgp-onu-edit-progress-list">
            <div className="sgp-onu-edit-progress-item">
              <span className="sgp-spin">📡</span> Pegando informações...
            </div>
            {(data.completedSteps || []).includes("edit_onu") && (
              <>
                <div className="sgp-onu-edit-progress-item success">
                  <span>✅</span> Informações salvas!
                </div>
                <div className="sgp-onu-edit-progress-item waiting">
                  <span className="sgp-spin">⏳</span> Fechando e voltando...
                </div>
              </>
            )}
          </div>

          <button
            className="sgp-btn sgp-btn-secondary sgp-btn-cancel-return"
            onClick={() => (window.location.href = `http://201.158.20.35:8000/admin/servicos/internet/${data.servicoIdOrigem}/`)}
          >
            ⬅ Cancelar e Voltar
          </button>
        </div>
      )}

      {screen === "origem_login_change" && (
        <div className="sgp-card sgp-card-highlight animate-fade">
          <div className="sgp-card-title">AÇÃO EM ANDAMENTO</div>
          <button className="sgp-btn sgp-btn-primary" onClick={handleChangeLogin}>
            🚀 Executar Troca de Login (Automático)
          </button>
        </div>
      )}
    </>
  );
};
