import type { ScreenHandler } from "./types";

export const handleEditOnu: ScreenHandler = async (ctx) => {
  const { isEnabled, isMasterEnabled, data, screen, isProcessing, automation } =
    ctx;

  if (screen === "origem_onu_edit") {
    if (
      isEnabled &&
      isMasterEnabled &&
      !isProcessing.current &&
      !(data.completedSteps || []).includes("edit_onu")
    ) {
      console.log("[Sidebar] Iniciando coleta automática de dados da ONU...");
      isProcessing.current = true;
      await automation.handleCollectOnu();
    }
  }
};
