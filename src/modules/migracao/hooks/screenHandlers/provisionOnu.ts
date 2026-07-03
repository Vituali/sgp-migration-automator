import { getFlag, setFlag } from "../../../../lib/sessionFlags";
import { sgp } from "../../../../lib/sgp";
import type { ScreenHandler } from "./types";

export const handleProvisionOnu: ScreenHandler = async (ctx) => {
  const {
    data,
    isProcessing,
    isFullyAutomatic,
    automation,
    screen: activeScreen,
    setProvisionCountdown,
    provisionCountdown,
    isEnabled,
    isMasterEnabled,
  } = ctx;

  if (activeScreen === "destino_auth_onu") {
    if (!getFlag("provisionTimerStarted")) {
      setFlag("provisionTimerStarted", Date.now());
      setProvisionCountdown(5);
    } else {
      const now = Date.now();
      const started = getFlag("provisionTimerStarted") ?? 0;
      const elapsed = Math.floor((now - started) / 1000);
      const remaining = Math.max(0, 5 - elapsed);
      if (remaining !== provisionCountdown) setProvisionCountdown(remaining);
    }

    if (
      isEnabled &&
      isMasterEnabled &&
      !isProcessing.current &&
      !(data.completedSteps || []).includes("auth_onu") &&
      !getFlag("authFillTriggered")
    ) {
      setFlag("authFillTriggered", true);
      if (isFullyAutomatic) {
        console.log(
          "[Sidebar] Automação (Full): Iniciando provisionamento completo..."
        );
        automation.handleProvision();
      } else {
        console.log("[Sidebar] Automação (Manual): Preenchendo formulário...");
        isProcessing.current = true;
        sgp.fillAuthOnu(data, false).finally(() => {
          isProcessing.current = false;
        });
      }
    }
  } else {
    setFlag("provisionTimerStarted", null);
    setFlag("authFillTriggered", false);
    if (provisionCountdown !== 0) setProvisionCountdown(0);
  }
};
