import { $, $$ } from "../../../../lib/domHelpers";
import { SELECTORS } from "../../../../lib/selectors";
import { sgp } from "../../../../lib/sgp";
import { toast } from "../../../../lib/toast";
import { getFlag, setFlag } from "../../../../lib/sessionFlags";
import type { ScreenHandler } from "./types";

export const handleDeauthOnu: ScreenHandler = async (ctx) => {
  const {
    isEnabled,
    isMasterEnabled,
    data,
    updateData,
    screen,
    isProcessing,
    isFullyAutomatic,
    automation,
  } = ctx;

  if (
    screen === "origem_servico" &&
    (data.completedSteps || []).includes("change_login") &&
    !(data.completedSteps || []).includes("deauth_onu")
  ) {
    const statusEl = $(SELECTORS.origem.serviceStatus);
    const statusText = statusEl?.textContent?.trim().toLowerCase();

    if (statusText === "pendente") {
      console.log(
        "[Sidebar] Status detectado como PENDENTE. Aguardando atualização..."
      );
      if (!getFlag("pendingRefreshSet")) {
        setFlag("pendingRefreshSet", true);
        toast.info(
          "Serviço está PENDENTE. Atualizando página em 4s para sincronizar...",
          4000
        );
        setTimeout(() => {
          window.location.reload();
        }, 4000);
      }
    }

    if (!data.session_disconnected) {
      updateData({ session_disconnected: true });
      return;
    }

    const fttxTab = $$("a.ui-tabs-anchor").find((el) =>
      el.textContent?.includes("FTTx Detalhes")
    );
    if (fttxTab) {
      const li = fttxTab.closest("li");
      const isInactive =
        li &&
        !li.classList.contains("ui-tabs-active") &&
        li.getAttribute("aria-selected") !== "true";
      if (isInactive) {
        console.log("[Sidebar] Abrindo aba FTTx Detalhes automaticamente...");
        fttxTab.click();
      } else {
        const isFttxLoaded =
          $(SELECTORS.origem.btnEditOnu) || $(SELECTORS.origemOnu.btnDeauth);

        if (isFttxLoaded && !isProcessing.current) {
          const needsEditOnu = !(
            data.serial &&
            ((data.serial || "").trim().toUpperCase().startsWith("FHTT") ||
              (data.serial || "").trim().toUpperCase().startsWith("NBEL"))
          );

          if (
            isEnabled &&
            isMasterEnabled &&
            !(data.completedSteps || []).includes("edit_onu") &&
            needsEditOnu
          ) {
            if (data.status !== "origem_editando_onu" && isFullyAutomatic) {
              console.log(
                "[Sidebar] Automação (Full): Iniciando coleta (Editar ONU)..."
              );
              isProcessing.current = true;
              updateData({ status: "origem_editando_onu" }).then(() => {
                sgp.goToEditOnu();
              });
            }
          } else if (
            isEnabled &&
            isMasterEnabled &&
            !(data.completedSteps || []).includes("deauth_onu")
          ) {
            if (data.status !== "origem_descadastrando" && isFullyAutomatic) {
              console.log(
                "[Sidebar] Automação (Full): Iniciando descadastro (Deauth ONU)..."
              );
              automation.handleDeauth();
            }
          }
        }
      }
    }
  }

  if (
    window.location.host.includes("53") &&
    data.status === "origem_descadastrando"
  ) {
    console.log(
      "[Sidebar] Auto-correção: Ajustando status para destino_ready no servidor .53"
    );
    updateData({ status: "destino_ready" });
  }
};
