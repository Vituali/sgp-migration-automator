import { memo } from "react";
import { DESTINO } from "../../../lib/constants";
import { findContractLink } from "../../../lib/domHelpers";
import { Icon } from "../../../lib/Icon";
import { SELECTORS } from "../../../lib/selectors";
import { setFlag } from "../../../lib/sessionFlags";
import { sgp } from "../../../lib/sgp";
import { toast } from "../../../lib/toast";
import type { MigrationData, StepId } from "../../../types/migration";

interface DestinoServicoCardsProps {
  screen: string;
  data: MigrationData;
  updateData: (updates: Partial<MigrationData>) => void;
  isProcessing: boolean;
  isSearchingOnu: boolean;
  isNavigatingToTl1: boolean;
  setIsNavigatingToTl1: (val: boolean) => void;
  refreshCountdown: number;
  hasOpticsData: boolean;
  hasTerminalError: boolean;
  currentServiceStatus: string;
  isSensitiveModel: boolean;
  isFHTT: boolean;
  skipResetOnu: boolean;
  tl1Done: boolean;
  handleSetFixedIp: () => void;
  handleSearchOnu: () => void;
}
export const DestinoServicoCards = memo<DestinoServicoCardsProps>(
  ({
    screen,
    data,
    updateData,
    isProcessing,
    isSearchingOnu,
    isNavigatingToTl1,
    setIsNavigatingToTl1,
    refreshCountdown,
    hasOpticsData,
    hasTerminalError,
    currentServiceStatus,
    isSensitiveModel,
    isFHTT,
    skipResetOnu,
    tl1Done,
    handleSetFixedIp,
    handleSearchOnu,
  }) => (
    <>
      {(screen === "destino_cliente_list" || screen === "destino_cliente") &&
        data.status !== "idle" && (
          <div className="sgp-card sgp-card-action-in-progress animate-fade">
            <div className="sgp-card-title">
              <Icon name="📌" size={16} /> ENTRAR NO CONTRATO
            </div>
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
                    !(data.completedSteps || []).includes("find_client_destino")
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
                  <span className="sgp-spin">
                    <Icon name="⚙️" size={14} />
                  </span>{" "}
                  Localizando e entrando...
                </>
              ) : (
                <>
                  <Icon name="🚀" size={16} /> 1. Entrar no Contrato de Destino
                  (Auto/Manual)
                </>
              )}
            </button>
          </div>
        )}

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
              <Icon name="🚀" size={16} /> AÇÕES NO .53
            </div>

            <div className="sgp-flex-col-gap-8">
              {!(data.completedSteps || []).includes("find_client_destino") && (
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
                  <Icon name="🛠️" size={16} /> 1. Confirmar: Cliente Encontrado
                  (.53)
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
                  <Icon name="🛠️" size={16} /> 1. Ir para Ativar Cliente (Manual)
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
                        const url = `${DESTINO}/admin/servicos/internet/${data.servicoIdDestino}/?tab=0`;
                        window.location.href = url;
                      }
                    }}
                  >
                    <Icon name="🌐" size={16} /> 2. Setar IP Fixo ({data.ip})
                  </button>
                )}

              {window.location.host.includes("53") &&
                (currentServiceStatus === "inativo" ||
                  currentServiceStatus === "desativado") && (
                  <div className="sgp-alert sgp-alert-error animate-pulse sgp-mb-12">
                    <Icon name="❌" size={16} /> CLIENTE INATIVO NO .53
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
                        <span className="sgp-spin">
                          <Icon name="⚙️" size={14} />
                        </span>{" "}
                        Buscando OLT/Serial...
                      </>
                    ) : (
                      <>
                        <Icon name="🛠️" size={16} /> {data.ip ? "3" : "2"}.
                        Buscar OLT e Serial (Manual)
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
                              toast.error("Aba FTTx Detalhes não encontrada.");
                          }}
                        >
                          <Icon name="🚀" size={16} /> {data.ip ? "4" : "3"}. Ir
                          para FTTx Detalhes (Reset/Potência)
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
                            <span className="sgp-spin">
                              <Icon name="⚙️" size={14} />
                            </span>{" "}
                            {isFHTT
                              ? "Resetando ONU..."
                              : "Abrindo Terminal..."}
                          </>
                        ) : hasOpticsData || tl1Done ? (
                          isFHTT ? (
                            <>
                              <Icon name="🚀" size={16} /> 4. Resetar ONU (FHTT)
                            </>
                          ) : (
                            <>
                              <Icon name="🚀" size={16} /> 4. Ir para Terminal
                              TL1
                            </>
                          )
                        ) : (
                          <>
                            <Icon name="⏳" size={16} /> 4. Aguardando
                            Potência...
                          </>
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
                              refreshCountdown > 0 ? "not-allowed" : "pointer",
                          }}
                          onClick={() => {
                            if (refreshCountdown === 0) {
                              setFlag("fttxTimerStarted", Date.now());
                            }
                          }}
                        >
                          {refreshCountdown > 0 ? (
                            <>
                              <Icon name="⏳" size={16} /> Aguardando p/
                              Recarregar ({refreshCountdown}s)
                            </>
                          ) : (
                            <>
                              <Icon name="🔄" size={16} /> Recarregar Página
                            </>
                          )}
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
                                <Icon name="⚠️" size={16} /> Parece que não
                                funcionou (Erro detectado) EM FASE DE TESTES
                              </>
                            ) : (
                              <>
                                <Icon name="✅" size={16} /> Parece que tá tudo
                                OK (Comando processado) EM FASE DE TESTES
                              </>
                            )}
                          </div>
                        )}

                        {!hasOpticsData && (
                          <div className="sgp-terminal-waiting-banner">
                            <Icon name="⏳" size={16} /> Aguardando retorno do
                            terminal...
                          </div>
                        )}

                        <button
                          className="sgp-btn sgp-btn-success sgp-btn-medium"
                          onClick={async () => {
                            if (!(data.completedSteps || []).includes("tl1")) {
                              const newSteps = Array.from(
                                new Set([
                                  ...(data.completedSteps || []),
                                  "tl1" as StepId,
                                ])
                              ) as StepId[];
                              await updateData({
                                completedSteps: newSteps,
                              });
                            }
                            const serviceId = data.servicoIdDestino;
                            if (serviceId)
                              window.location.href = `${DESTINO}/admin/servicos/internet/${serviceId}/?tab=1`;
                            else window.history.back();
                          }}
                        >
                          <Icon name="✅" size={16} /> TL1 Enviado / Voltar p/
                          Contrato
                        </button>

                        <button
                          disabled={refreshCountdown > 0}
                          className={`sgp-btn sgp-btn-error ${refreshCountdown > 0 ? "sgp-btn-secondary" : ""}`}
                          style={{
                            opacity: refreshCountdown > 0 ? 0.5 : 1,
                            cursor:
                              refreshCountdown > 0 ? "not-allowed" : "pointer",
                          }}
                          onClick={() => {
                            if (refreshCountdown > 0) return;
                            const btnPrincipal =
                              document.querySelector('button[type="submit"]') ||
                              document.querySelector('input[type="submit"]') ||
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
                            }
                            setFlag("tl1TimerStarted", Date.now());
                          }}
                        >
                          {refreshCountdown > 0 ? (
                            <>
                              <Icon name="⏳" size={16} /> Recarregando (
                              {refreshCountdown}s)
                            </>
                          ) : (
                            <>
                              <Icon name="🔄" size={16} /> 5. Tentar Novamente /
                              Atualizar Terminal
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </>
                )}
            </div>
          </div>
        )}
    </>
  )
);
