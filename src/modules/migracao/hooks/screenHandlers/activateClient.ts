import { $, $$, findContractLink } from "../../../../lib/domHelpers";
import { getFlag, setFlag } from "../../../../lib/sessionFlags";
import { clickOrSimulate } from "../../../../lib/sgp";
import { toast } from "../../../../lib/toast";
import type { ScreenHandler } from "./types";

export const handleActivateClient: ScreenHandler = async (ctx) => {
  const {
    data,
    updateData,
    isProcessing,
    isFullyAutomatic,
    automation,
    screen: activeScreen,
    isEnabled,
    isMasterEnabled,
    currentServiceStatus,
  } = ctx;

  if (
    data.status?.startsWith("destino_") &&
    (activeScreen === "destino_servico" ||
      activeScreen === "destino_servico_info" ||
      activeScreen === "destino_cliente" ||
      activeScreen === "destino_cliente_list") &&
    (data.completedSteps || []).includes("find_client_destino") &&
    !(data.completedSteps || []).includes("activate_client")
  ) {
    if (
      isEnabled &&
      isMasterEnabled &&
      (activeScreen === "destino_cliente" ||
        activeScreen === "destino_cliente_list") &&
      !isProcessing.current
    ) {
      const links = $$(
        'a[href*="/admin/servicos/internet/"], a[href*="/admin/servicos/internet/detail/"], a[href*="/admin/contrato/"]'
      );
      const targetLink = findContractLink(links, data);
      if (targetLink) {
        console.log(
          "[Sidebar] Automação: Entrando no contrato de internet encontrado..."
        );
        isProcessing.current = true;
        targetLink.click();
        return;
      }
    }

    if (
      activeScreen === "destino_servico" ||
      activeScreen === "destino_servico_info"
    ) {
      const statusText = currentServiceStatus;

      if (statusText === "inativo" || statusText === "desativado") {
        if (!getFlag("statusWarned")) {
          setFlag("statusWarned", true);
          toast.warning(
            "⚠️ Atenção: Cliente INATIVO no destino. É necessário ativar antes de provisionar."
          );
        }
        if (
          isFullyAutomatic &&
          !isProcessing.current &&
          !(data.completedSteps || []).includes("activate_client")
        ) {
          const btn = $('a[href*="/status/add/"]');
          if (btn) {
            console.log("[AutoConfirm] Navegando para Ativação...");
            const contractMatch = btn
              .getAttribute("href")
              ?.match(/\/contrato\/(\d+)\//);
            const contratoId = contractMatch ? contractMatch[1] : "";
            if (contratoId) {
              updateData({ contratoIdDestino: contratoId }).then(() => {
                btn.click();
              });
            } else {
              btn.click();
            }
          }
        }
        return;
      }

      const btn =
        $('a[href*="/status/add/"]') ||
        $$("a.button.green, a.button").find((el) =>
          el.textContent?.includes("Status")
        );

      if (
        isEnabled &&
        isMasterEnabled &&
        btn &&
        !isProcessing.current &&
        isFullyAutomatic
      ) {
        console.log(
          "[Sidebar] Automação (Full): Tela de serviço detectada. Iniciando ativação..."
        );
        isProcessing.current = true;
        const contractMatch = btn
          .getAttribute("href")
          ?.match(/\/contrato\/(\d+)\//);
        const contratoId = contractMatch ? contractMatch[1] : "";
        updateData({
          status: "destino_ativando",
          ...(contratoId ? { contratoIdDestino: contratoId } : {}),
        }).then(async () => {
          await clickOrSimulate(
            btn as HTMLElement,
            "Iniciar Ativação",
            "a[href*='/status/add/']",
            isMasterEnabled
          );
        });
      }
    }
  }

  if (
    isEnabled &&
    isMasterEnabled &&
    activeScreen === "destino_status_add" &&
    !(data.completedSteps || []).includes("activate_client")
  ) {
    if (!isProcessing.current) {
      console.log(
        "[Sidebar] Automação: Tela de ativação detectada. Chamando handleActivate..."
      );
      automation.handleActivate();
    }
  }
};
