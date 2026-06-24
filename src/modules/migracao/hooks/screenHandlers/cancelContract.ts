import { $ } from "../../../../lib/domHelpers";
import { SELECTORS } from "../../../../lib/selectors";
import type { StepId } from "../../../../types/migration";
import type { ScreenHandler } from "./types";

export const handleCancelContract: ScreenHandler = async (ctx) => {
  const {
    isEnabled,
    isMasterEnabled,
    data,
    updateData,
    screen,
    isProcessing,
    automation,
  } = ctx;

  if (
    screen === "origem_servico" &&
    !(data.completedSteps || []).includes("change_login") &&
    (data.completedSteps || []).includes("cancel_contract")
  ) {
    const currentLoginOnPage =
      $(SELECTORS.origem.login)?.innerText.trim() || "";
    const expectedAlteredLogin = (data.loginOriginal || "") + "1";

    if (
      currentLoginOnPage === expectedAlteredLogin &&
      expectedAlteredLogin.length > 3
    ) {
      console.log(
        "[Sidebar] Detectado que o login já foi alterado. Sincronizando passo..."
      );
      const updatedStepsArr = Array.from(
        new Set([...(data.completedSteps || []), "change_login"])
      ) as StepId[];
      updateData({
        completedSteps: updatedStepsArr,
        loginAlterado: currentLoginOnPage,
      });
    }
  }

  if (
    screen === "origem_servico" &&
    !(data.completedSteps || []).includes("edit_onu") &&
    (data.completedSteps || []).includes("change_login")
  ) {
    if (data.onuLogin || data.wifiPassword || data.onuPassword) {
      console.log(
        "[Sidebar] Detectado que a ONU já foi editada/coletada. Sincronizando passo..."
      );
      const updatedStepsArr = Array.from(
        new Set([...(data.completedSteps || []), "edit_onu"])
      ) as StepId[];
      updateData({ completedSteps: updatedStepsArr });
    }
  }

  if (
    isEnabled &&
    isMasterEnabled &&
    screen === "origem_servico" &&
    (data.status === "confirming" || data.status === "origem_cancelando") &&
    !(data.completedSteps || []).includes("cancel_contract")
  ) {
    if (!isProcessing.current) {
      console.log("[Sidebar] Automação: Indo para a tela de cancelamento...");
      isProcessing.current = true;
      automation.handleGoToCancel();
      setTimeout(() => {
        isProcessing.current = false;
      }, 3000);
    }
  }

  if (
    screen === "origem_contrato_cancel" &&
    (data.status === "confirming" || data.status === "origem_cancelando")
  ) {
    const isAlreadyCancelled = (data.completedSteps || []).includes(
      "cancel_contract"
    );
    const bodyTextLow = document.body.innerText.toLowerCase();
    const hasFidelidadeWarning =
      bodyTextLow.includes("fidelidade") ||
      bodyTextLow.includes("plano de conta") ||
      bodyTextLow.includes("multa");

    if (!isAlreadyCancelled || hasFidelidadeWarning) {
      console.log(
        "[Sidebar] Tela de cancelamento detectada. Disparando handleCancel..."
      );
      automation.handleCancel();
    }
  }

  if (
    screen === "origem_login_change" &&
    (data.status === "confirming" ||
      data.status === "origem_login" ||
      data.status === "origem_cancelando") &&
    !(data.completedSteps || []).includes("change_login")
  ) {
    console.log(
      "[Sidebar] Tela de alteração de login detectada. Disparando handleChangeLogin..."
    );
    automation.handleChangeLogin();
  }
};
