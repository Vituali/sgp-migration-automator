import React from 'react';
import type { MigrationData, StepId } from '../../../types/migration';
import { findContractLink } from '../../../lib/domHelpers';
import { sgp } from '../../../lib/sgp';
import { toast } from '../../../lib/toast';
import { SELECTORS } from '../../../lib/selectors';
import { DataPreview } from '../../../content/components';

interface DestinoActionPanelProps {
  screen: string;
  data: MigrationData;
  isProcessing: React.RefObject<boolean>;
  updateData: (updates: Partial<MigrationData>) => void;
  handleSetFixedIp: () => void;
  currentServiceStatus: string;
  isSearchingOnu: boolean;
  handleSearchOnu: () => void;
  isSensitiveModel: boolean;
  isFHTT: boolean;
  skipResetOnu: boolean;
  hasSignal: boolean;
  isNavigatingToTl1: boolean;
  setIsNavigatingToTl1: (val: boolean) => void;
  refreshCountdown: number;
  hasOpticsData: boolean;
  hasTerminalError: boolean;
  isFullyAutomatic: boolean;
  handleProvision: () => void;
  handleActivate: () => void;
  handleFinishAndReset: (closeTab?: boolean) => void;
  handleReset: () => void;
  provisionCountdown: number;
}

export const DestinoActionPanel: React.FC<DestinoActionPanelProps> = ({
  screen,
  data,
  isProcessing,
  updateData,
  handleSetFixedIp,
  currentServiceStatus,
  isSearchingOnu,
  handleSearchOnu,
  isSensitiveModel,
  isFHTT,
  skipResetOnu,
  hasSignal,
  isNavigatingToTl1,
  setIsNavigatingToTl1,
  refreshCountdown,
  hasOpticsData,
  hasTerminalError,
  isFullyAutomatic,
  handleProvision,
  handleActivate,
  handleFinishAndReset,
  handleReset,
  provisionCountdown,
}) => {
  const tl1Done = (data.completedSteps || []).includes("tl1");

  return (
    <>
      {(screen === "destino_cliente_list" || screen === "destino_cliente") && data.status !== 'idle' && (
        <div className="sgp-card sgp-card-action-in-progress animate-fade">
          <div className="sgp-card-title">AÇÃO EM ANDAMENTO</div>
          <button
            disabled={isProcessing.current || undefined}
            className="sgp-btn sgp-btn-success"
            onClick={() => {
              const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"], a[href*="/admin/cliente/"]')) as HTMLElement[];
              const targetLink = findContractLink(links, data);
              if (targetLink) {
                console.log("[SGP] Clicando manualmente no contrato encontrado...");
                const selector = targetLink.id ? `#${targetLink.id}` : 'a[href*="/admin/servicos/internet/"]';
                sgp.clickInMainWorld(targetLink, selector);
                if (!(data.completedSteps || []).includes("find_client_destino")) {
                  updateData({ completedSteps: Array.from(new Set([...(data.completedSteps || []), "find_client_destino"])) as StepId[] });
                }
              } else {
                toast.error("Não identifiquei o cliente nesta lista. Por favor, entre manualmente.");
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

      {(screen === "destino_servico" || screen === "destino_servico_info" || screen === "destino_ip_add" || screen === "destino_cliente" || screen === "destino_cliente_list" || screen === "destino_fttx" || screen === "destino_onu_tl1") && (data.status?.startsWith("destino_") || data.status === "origem_descadastrando") && !(data.completedSteps || []).includes("check_online") && (
        <div className="sgp-card sgp-action-card-destino">
          <div className="sgp-card-title">AÇÕES NO .53</div>

          <div className="sgp-flex-col-gap-8">
            {!(data.completedSteps || []).includes("find_client_destino") && (
              <button
                className="sgp-btn sgp-btn-primary"
                onClick={() => {
                  const newSteps = Array.from(new Set([...(data.completedSteps || []), "find_client_destino"])) as StepId[];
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
                  const btn = document.querySelector('a[href*="/status/add/"]');
                  if (btn) (btn as HTMLElement).click();
                  else toast.error("Botão de Status (Ativar) não encontrado.");
                }}
              >
                🛠️ 1. Ir para Ativar Cliente (Manual)
              </button>
            )}

            {(data.completedSteps || []).includes("activate_client") && data.ip && !(data.completedSteps || []).includes("set_fixed_ip") && (
              <button
                className="sgp-btn sgp-btn-alert-pulse"
                onClick={() => {
                  const hasField = document.querySelector(SELECTORS.destinoIp.ip);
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

            {window.location.host.includes("53") && (currentServiceStatus === 'inativo' || currentServiceStatus === 'desativado') && (
              <div className="sgp-alert sgp-alert-error animate-pulse sgp-mb-12">
                ❌ CLIENTE INATIVO NO .53<br />
                Ative o cliente antes de provisionar.
              </div>
            )}

            {(data.completedSteps || []).includes("activate_client") && !(data.completedSteps || []).includes("auth_onu") && (
              <button
                disabled={isSearchingOnu || (window.location.host.includes("53") && (currentServiceStatus === 'inativo' || currentServiceStatus === 'desativado'))}
                className={`sgp-btn sgp-btn-primary ${isSearchingOnu ? 'sgp-btn-loading' : ''}`}
                onClick={handleSearchOnu}
              >
                {isSearchingOnu ? (
                  <>
                    <span className="sgp-spin">⚙️</span> Buscando OLT/Serial...
                  </>
                ) : (
                  <>🛠️ {data.ip ? "3" : "2"}. Buscar OLT e Serial (Manual)</>
                )}
              </button>
            )}

            {((data.completedSteps || []).includes("auth_onu") || screen === "destino_fttx" || screen === "destino_onu_tl1") && (!isSensitiveModel || (isFHTT && !skipResetOnu)) && (
              <>
                {screen !== "destino_fttx" && screen !== "destino_onu_tl1" && (
                  <button className="sgp-btn sgp-btn-success" onClick={() => {
                    const tabLink = document.querySelector('a[href*="/detail/"]') as HTMLElement;
                    if (tabLink) {
                      tabLink.setAttribute('target', '_self');
                      tabLink.click();
                    } else toast.error("Aba FTTx Detalhes não encontrada.");
                  }}>
                    🚀 {data.ip ? "4" : "3"}. Ir para FTTx Detalhes (Reset/Potência)
                  </button>
                )}

                {screen === "destino_fttx" && (
                  <button
                    disabled={(!hasSignal && !tl1Done) || isNavigatingToTl1}
                    className={`sgp-btn ${hasSignal || tl1Done ? 'sgp-btn-success' : 'sgp-btn-secondary'} ${isNavigatingToTl1 ? 'sgp-btn-loading' : ''}`}
                    style={{ opacity: hasSignal || tl1Done ? 1 : 0.7 }}
                    onClick={() => {
                      if (isFHTT) {
                        const resetBtn = document.querySelector(SELECTORS.resetOnu.btnReset) as HTMLElement;
                        if (resetBtn) {
                          console.log("[Sidebar] Resetando ONU FHTT...");
                          setIsNavigatingToTl1(true);
                          resetBtn.setAttribute('target', '_self');
                          resetBtn.click();
                        } else {
                          toast.error("Botão Reset ONU não encontrado.");
                        }
                      } else {
                        const tl1Btn = document.querySelector('a[href*="/tl1/cmd/"]') as HTMLElement;
                        if (tl1Btn) {
                          console.log("[Sidebar] Indo para o terminal TL1...");
                          setIsNavigatingToTl1(true);
                          tl1Btn.setAttribute('target', '_self');
                          tl1Btn.click();
                        } else {
                          toast.error("Botão do Terminal TL1 não encontrado.");
                        }
                      }
                    }}>
                    {isNavigatingToTl1 ? (
                      <><span className="sgp-spin">⚙️</span> {isFHTT ? "Resetando ONU..." : "Abrindo Terminal..."}</>
                    ) : (
                      hasSignal || tl1Done ? (isFHTT ? "🚀 4. Resetar ONU (FHTT)" : "🚀 4. Ir para Terminal TL1") : "⏳ 4. Aguardando Potência..."
                    )}
                  </button>
                )}

                {screen === "destino_fttx" && !hasSignal && !tl1Done && (
                  <button
                    disabled={refreshCountdown > 0}
                    className={`sgp-btn ${refreshCountdown > 0 ? 'sgp-btn-secondary' : 'sgp-btn-refresh-page'}`}
                    style={{
                      opacity: (refreshCountdown > 0) ? 0.5 : 0.8,
                      cursor: (refreshCountdown > 0) ? 'not-allowed' : 'pointer'
                    }}
                    onClick={() => {
                      window.location.reload();
                    }}
                  >
                    {refreshCountdown > 0 ? (
                      `⏳ Aguardando p/ Recarregar (${refreshCountdown}s)`
                    ) : (
                      "🔄 Recarregar Página"
                    )}
                  </button>
                )}

                {screen === "destino_onu_tl1" && (
                  <div className="sgp-flex-col-gap-8">
                    {hasOpticsData && (
                      <div className={`sgp-feedback-banner ${hasTerminalError ? 'sgp-feedback-error' : 'sgp-feedback-success'}`}>
                        {hasTerminalError ? (
                          <>⚠️ Parece que não funcionou (Erro detectado) EM FASE DE TESTES</>
                        ) : (
                          <>✅ Parece que tá tudo OK (Comando processado) EM FASE DE TESTES</>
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
                      onClick={() => {
                        const serviceId = data.servicoIdDestino;
                        if (serviceId) window.location.href = `http://201.158.20.53:8000/admin/servicos/internet/${serviceId}/?tab=1`;
                        else window.history.back();
                      }}
                    >
                      ✅ TL1 Enviado / Voltar p/ Contrato
                    </button>

                    <button className="sgp-btn sgp-btn-error" onClick={() => {
                      const btnPrincipal = document.querySelector('button[type="submit"]') ||
                        document.querySelector('input[type="submit"]') ||
                        Array.from(document.querySelectorAll('button, a.button')).find(el =>
                          el.textContent?.toLowerCase().includes("consultar") ||
                          el.textContent?.toLowerCase().includes("enviar") ||
                          el.textContent?.toLowerCase().includes("executar")
                        );

                      if (btnPrincipal) {
                        toast.info("Enviando comando TL1...");
                        (btnPrincipal as HTMLElement).click();
                      } else {
                        toast.info("Atualizando página do terminal...");
                        window.location.reload();
                      }
                    }}>
                      🔄 5. Tentar Novamente / Atualizar Terminal
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {screen === "destino_auth_onu" && (
        <div className="sgp-flex-col-gap-8">
          <div className="sgp-mb-8">
            <DataPreview data={data} onUpdate={updateData} />
          </div>

          {(!(data.completedSteps || []).includes("auth_onu") && ((window as any)._auth_fill_triggered || provisionCountdown > 0)) && (
            <button
              disabled={provisionCountdown > 0}
              className={`sgp-btn ${provisionCountdown > 0 ? 'sgp-btn-secondary' : 'sgp-btn-success'} sgp-btn-provision-confirm`}
              title={provisionCountdown > 0 ? "Aguarde o temporizador..." : "Atalho: Alt + Enter"}
              style={{
                cursor: provisionCountdown > 0 ? "not-allowed" : "pointer",
                opacity: provisionCountdown > 0 ? 0.7 : 1
              }}
              onClick={() => {
                const btn = document.querySelector(SELECTORS.destinoAuth.btnCadastrar) as HTMLElement;
                if (btn) {
                  const completed = Array.from(new Set([...(data.completedSteps || []), "auth_onu"])) as StepId[];
                  updateData({
                    completedSteps: completed,
                    status: "destino_provisionando"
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
                  if (isProcessing.current) return;
                  // Força sincronia do ref de processamento
                  (isProcessing as any).current = true;
                  sgp.fillAuthOnu(data, false).finally(() => {
                    (isProcessing as any).current = false;
                  });
                }
              }}
            >
              🚀 3. Auto-Preencher Formulário
            </button>
          )}
        </div>
      )}

      {screen === "destino_status_add" && data.status !== 'idle' && (
        <div className="sgp-card sgp-card-highlight animate-fade">
          <div className="sgp-card-title">AÇÃO EM ANDAMENTO</div>
          <button className="sgp-btn sgp-btn-primary" onClick={handleActivate}>
            🚀 Executar Ativação no Destino (Automático)
          </button>
        </div>
      )}

      {screen === "destino_ip_add" && data.ip && !(data.completedSteps || []).includes("set_fixed_ip") && (
        <div className="sgp-card sgp-card-highlight animate-fade">
          <div className="sgp-card-title">AÇÃO EM ANDAMENTO</div>
          <button
            disabled={(isProcessing.current || undefined) || (data.completedSteps || []).includes("set_fixed_ip")}
            className="sgp-btn sgp-btn-primary"
            onClick={handleSetFixedIp}
          >
            {(data.completedSteps || []).includes("set_fixed_ip") ? "✅ IP Fixo Salvo!" : (isProcessing.current ? "⏳ Salvando..." : `🚀 Setar IP Fixo (${data.ip})`)}
          </button>
        </div>
      )}

      {(screen === "destino_servico" || screen === "destino_servico_info") && (data.completedSteps || []).includes("auth_onu") && !(data.completedSteps || []).includes("check_online") && (
        <div className="sgp-card sgp-card-vigia animate-fade">
          <div className="sgp-card-title">🔍 VIGIA ONLINE</div>
          <div className="sgp-vigia-text">
            <div className="sgp-vigia-status-row">
              <span className="sgp-spin">📡</span> <b>Monitorando conexão...</b>
            </div>
            <p className="sgp-vigia-paragraph">
              Aguardando o SGP detectar o cliente como <b className="sgp-success">ATIVO</b> ou <b className="sgp-success">EM USO</b> no destino.
            </p>
            <p className="sgp-vigia-hint">
              💡 O botão de <b>Finalizar</b> aparecerá automaticamente assim que o sinal for detectado.
            </p>
          </div>
        </div>
      )}

      {(data.completedSteps || []).includes("check_online") && (
        <div className="sgp-finish-section">
          {data.ip && !(data.completedSteps || []).includes("set_fixed_ip") && (
            <div className="sgp-card sgp-card-ip-alert animate-fade">
              <div className="sgp-card-title">⚠️ IP FIXO DETECTADO</div>
              <div className="sgp-ip-alert-desc">
                O cliente possui o IP fixo: <b style={{ color: '#fff' }}>{data.ip}</b>. <br />
                Não esqueça de vinculá-lo no destino!
              </div>
              <button
                className="sgp-btn sgp-btn-alert-pulse"
                onClick={() => {
                  const hasField = document.querySelector(SELECTORS.destinoIp.ip);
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

      {!(data.completedSteps || []).includes("check_online") && data.status !== 'idle' && window.location.host.includes("53") && (
        <button
          className="sgp-btn sgp-btn-secondary sgp-btn-emergency-reset"
          onClick={handleReset}
        >
          Reiniciar / Limpar tudo
        </button>
      )}
    </>
  );
};
