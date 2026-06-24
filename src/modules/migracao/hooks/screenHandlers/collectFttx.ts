import { $$, isOfflineElement } from "../../../../lib/domHelpers";
import { sgp } from "../../../../lib/sgp";
import { playNotificationSound } from "../../../../lib/notifications";
import { getFlag, setFlag } from "../../../../lib/sessionFlags";
import type { ScreenHandler, ScreenHandlerContext } from "./types";

export const handleCollectFttx: ScreenHandler = async (ctx) => {
  const { isEnabled, isMasterEnabled, data, updateData, screen } =
    ctx as ScreenHandlerContext & {
      isEnabled: boolean;
      isMasterEnabled: boolean;
    };

  if (screen === "origem_servico" && data.status === "collecting") {
    const isOfflineVal = isOfflineElement(document);
    if (isOfflineVal && !getFlag("offlineAlertPlayed")) {
      setFlag("offlineAlertPlayed", true);
      console.log(
        "[Sidebar] Alerta sonoro: Cliente Offline detectado na origem."
      );
      playNotificationSound("alert");
    }

    if (!data.oltNome || !data.serial || !data.ponLabel) {
      const tab = $$("a.ui-tabs-anchor").find(
        (el) =>
          el.textContent?.includes("FTTx Detalhes") ||
          el.innerText.includes("FTTx Detalhes") ||
          el.innerHTML.includes("FTTx Detalhes")
      );

      if (tab) {
        const li = tab.closest("li");
        const isActive =
          li &&
          (li.classList.contains("ui-tabs-active") ||
            li.classList.contains("ui-state-active") ||
            tab.getAttribute("aria-selected") === "true" ||
            li.getAttribute("aria-selected") === "true");

        if (isEnabled && isMasterEnabled && !isActive) {
          console.log(
            "[Sidebar] Faltam dados. Clicando na aba FTTx Detalhes..."
          );
          tab.click();
        } else {
          console.log("[Sidebar] Aba FTTx aberta. Coletando dados...");
          const extraData = sgp.parseFttxDetails();
          if (extraData.oltNome || extraData.serial) {
            updateData(extraData);
          }
        }
      } else {
        const extraData = sgp.parseFttxDetails();
        if (extraData.oltNome || extraData.serial) {
          updateData(extraData);
        }
      }
    }
  }
};
