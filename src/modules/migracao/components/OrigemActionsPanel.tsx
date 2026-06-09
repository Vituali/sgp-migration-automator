/**
 * 🟢 NEXUS SGP — OrigemActionsPanel (OrigemActionsPanel.tsx)
 *
 * Painel de ações que são executadas no servidor de ORIGEM (.35):
 * cancelar contrato, trocar login, editar ONU, descadastrar ONU e
 * navegar para o destino.
 *
 * Renderizado quando status !== 'idle' e screen não começa com "destino_".
 */

import React from 'react';
import { sgp } from '../../../lib/sgp';
import type { MigrationData, StepId } from '../../../types/migration';

interface OrigemActionsPanelProps {
  data: MigrationData;
  screen: string;
  isProcessing: React.RefObject<boolean>;
  queue: string[];
  queueIndex: number;
  updateData: (updates: Partial<MigrationData>) => void;

  handleGoToCancel: () => void;
  handleGoToChangeLogin: () => void;
  handleDeauth: () => void;
  handleOpenDestinoSearch: (keepParams?: boolean, forceNewTab?: boolean) => void;
  handleNextInQueue: () => void;
  handleReset: () => void;
  handleCancel: () => void;
  handleChangeLogin: () => void;
}

export const OrigemActionsPanel: React.FC<OrigemActionsPanelProps> = ({
  data,
  screen,
  isProcessing,
  queue,
  queueIndex,
  updateData,
  handleGoToCancel,
  handleGoToChangeLogin,
  handleDeauth,
  handleOpenDestinoSearch,
  handleNextInQueue,
  handleReset,
  handleCancel,
  handleChangeLogin,
}) => {
  const completed = data.completedSteps || [];
  const isSensitiveModel =
    (data.serial || '').trim().toUpperCase().startsWith('FHTT') ||
    (data.serial || '').trim().toUpperCase().startsWith('NBEL');

  const showOrigemActions =
    (data.status === 'confirming' ||
      data.status === 'origem_cancelando' ||
      data.status === 'origem_login' ||
      data.status === 'origem_editando_onu' ||
      data.status === 'origem_descadastrando' ||
      data.status === 'destino_ready') &&
    !(screen || '').startsWith('destino_');

  return (
    <>
      {/* Tela de Cancelamento */}
      {screen === 'origem_contrato_cancel' && (
        <div className="sgp-card sgp-card-highlight animate-fade">
          <div className="sgp-card-title">AÇÃO EM ANDAMENTO</div>
          <button className="sgp-btn sgp-btn-primary" onClick={handleCancel}>
            🚀 Executar Cancelamento (Automático)
          </button>
        </div>
      )}

      {/* Tela de Troca de Login */}
      {screen === 'origem_login_change' && (
        <div className="sgp-card sgp-card-highlight animate-fade">
          <div className="sgp-card-title">AÇÃO EM ANDAMENTO</div>
          <button className="sgp-btn sgp-btn-primary" onClick={handleChangeLogin}>
            🚀 Executar Troca de Login (Automático)
          </button>
        </div>
      )}

      {/* Tela de Edição de ONU */}
      {screen === 'origem_onu_edit' && (
        <div className="sgp-card sgp-card-onu-edit animate-fade">
          <div className="sgp-card-title">⚡ PROCESSANDO EDIÇÃO</div>
          <div className="sgp-onu-edit-progress-list">
            <div className="sgp-onu-edit-progress-item">
              <span className="sgp-spin">📡</span> Pegando informações...
            </div>
            {completed.includes('edit_onu') && (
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
            onClick={() =>
              (window.location.href = `http://201.158.20.35:8000/admin/servicos/internet/${data.servicoIdOrigem}/`)
            }
          >
            ⬅ Cancelar e Voltar
          </button>
        </div>
      )}

      {/* Painel principal de ações de origem */}
      {showOrigemActions && (
        <div className="sgp-card sgp-action-card-origem">
          <div className="sgp-card-title">AÇÕES NO .35</div>
          <div className="sgp-flex-col-gap-8">

            {!completed.includes('cancel_contract') && (
              <button
                disabled={screen === 'origem_contrato_cancel' || (isProcessing.current || undefined)}
                className="sgp-btn sgp-btn-secondary"
                onClick={handleGoToCancel}
              >
                {screen === 'origem_contrato_cancel' ? '⏳ Preenchendo Cancelamento...' : '🚀 1. Ir para Cancelar (Auto)'}
              </button>
            )}

            {completed.includes('cancel_contract') && !completed.includes('change_login') && (
              <button
                disabled={screen === 'origem_login_change' || (isProcessing.current || undefined)}
                className="sgp-btn sgp-btn-secondary"
                onClick={handleGoToChangeLogin}
              >
                {screen === 'origem_login_change' ? '⏳ Preenchendo Login...' : '🚀 2. Ir para Alterar Login (Auto)'}
              </button>
            )}

            {completed.includes('change_login') && !completed.includes('edit_onu') &&
              screen === 'origem_servico' && !isSensitiveModel && (
                <button onClick={() => sgp.goToEditOnu()} className="sgp-btn sgp-btn-secondary">
                  🛠️ 3. Ir para Editar ONU (Manual)
                </button>
              )}

            {completed.includes('change_login') &&
              (completed.includes('edit_onu') || isSensitiveModel) &&
              !completed.includes('deauth_onu') && (
                <button className="sgp-btn sgp-btn-danger" onClick={handleDeauth}>
                  💀 4. Descadastrar ONU (Manual)
                </button>
              )}

            {completed.includes('deauth_onu') && (
              <div className="sgp-flex-col-gap-8">
                <button className="sgp-btn sgp-btn-success" onClick={() => handleOpenDestinoSearch(true, false)}>
                  🚀 2. Abrir Cadastro no .53
                </button>

                {queue && queueIndex < queue.length - 1 && (
                  <button className="sgp-btn sgp-btn-primary" onClick={handleNextInQueue}>
                    ⏩ Ir para o Próximo ({queue[queueIndex + 1]})
                  </button>
                )}

                <button className="sgp-btn sgp-btn-secondary sgp-btn-queue-reset" onClick={handleReset}>
                  🧹 Nova Migração (Limpar Tudo)
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirmar encontrar cliente na lista do .35 */}
      {screen === 'origem_cliente' && data.status !== 'idle' && (
        <div className="sgp-card sgp-card-action-in-progress animate-fade">
          <div className="sgp-card-title">AÇÃO EM ANDAMENTO</div>
          <button
            disabled={isProcessing.current || undefined}
            className="sgp-btn sgp-btn-primary"
            onClick={() => {
              const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]')) as HTMLElement[];
              const target = links.find(l => {
                const row = l.closest('tr');
                return row?.textContent?.includes(data.loginOriginal || '');
              });
              if (target) target.click();
              else alert('Nenhum contrato de internet encontrado.');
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

      {/* Confirmar cliente na lista de destino */}
      {(screen === 'destino_cliente_list' || screen === 'destino_cliente') && data.status !== 'idle' && (
        <div className="sgp-card sgp-card-action-in-progress animate-fade">
          <div className="sgp-card-title">AÇÃO EM ANDAMENTO</div>
          <button
            disabled={isProcessing.current || undefined}
            className="sgp-btn sgp-btn-success"
            onClick={() => {
              const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]')) as HTMLElement[];
              const target = links.find(l => l.closest('tr')?.textContent?.includes(data.loginOriginal || ''));
              if (target) {
                const selector = target.id ? `#${target.id}` : 'a[href*="/admin/servicos/internet/"]';
                sgp.clickInMainWorld(target, selector);
                if (!completed.includes('find_client_destino')) {
                  updateData({ completedSteps: Array.from(new Set([...completed, 'find_client_destino'])) as StepId[] });
                }
              } else {
                import('../../../lib/toast').then(({ toast }) => toast.error('Não identifiquei o cliente nesta lista.'));
              }
            }}
          >
            {isProcessing.current ? (
              <><span className="sgp-spin">⚙️</span> Localizando e entrando...</>
            ) : (
              <>🚀 1. Entrar no Contrato de Destino (Auto/Manual)</>
            )}
          </button>
        </div>
      )}
    </>
  );
};

export default OrigemActionsPanel;
