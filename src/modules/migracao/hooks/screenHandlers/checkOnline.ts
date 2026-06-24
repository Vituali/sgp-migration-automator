import { DESTINO } from "../../../../lib/constants";
import { storage } from "../../../../lib/storage";
import { toast } from "../../../../lib/toast";
import type { StepId } from "../../../../types/migration";
import type { ScreenHandler } from "./types";

export const handleCheckOnline: ScreenHandler = async (ctx) => {
  const {
    data,
    updateData,
    isProcessing,
    vigiaTimer,
    lastRedirect,
    screen: activeScreen,
    isEnabled,
    isMasterEnabled,
  } = ctx;

  const isOnuAuthDone = (data.completedSteps || []).includes("auth_onu");
  const isTl1Concluded = (data.completedSteps || []).includes("tl1");

  if (
    (activeScreen === "destino_servico" ||
      activeScreen === "destino_servico_info" ||
      activeScreen === "destino_fttx") &&
    isOnuAuthDone &&
    isTl1Concluded &&
    !(data.completedSteps || []).includes("check_online")
  ) {
    const statusConn = document.getElementById("statusconn");
    const onlineH1 = statusConn?.querySelector("h1");

    if (onlineH1 && onlineH1.innerText.toLowerCase().includes("online")) {
      console.log(
        "[Sidebar] Checkmate! Cliente ONLINE. Finalizando parte do .53."
      );
      const newSteps = Array.from(
        new Set([...(data.completedSteps || []), "check_online"])
      ) as StepId[];

      await updateData({
        completedSteps: newSteps,
        status: "done",
      });

      toast.success("✨ CLIENTE ONLINE! Parte do destino concluída.", 10000);

      if (vigiaTimer.current) {
        clearTimeout(vigiaTimer.current);
        vigiaTimer.current = null;
      }
    } else if (
      isEnabled &&
      isMasterEnabled &&
      activeScreen === "destino_servico_info" &&
      document.readyState === "complete"
    ) {
      if (!data.checkOnlineStartTime) {
        updateData({ checkOnlineStartTime: Date.now() });
      }
      if (!isProcessing.current && !vigiaTimer.current) {
        console.log(
          "[Sidebar] Aguardando conexão PPPoE subir... Refresh em 35s."
        );
        isProcessing.current = true;
        vigiaTimer.current = setTimeout(async () => {
          const newSteps =
            (await storage.getMigrationData())?.completedSteps || [];
          if (newSteps.includes("check_online")) {
            console.log("[Sidebar] Refresh cancelado: Cliente já está online.");
            vigiaTimer.current = null;
            isProcessing.current = false;
            return;
          }
          const newRetry = (data.retryCount || 0) + 1;
          console.log(
            `[Sidebar] Trava de segurança: incrementando retry para ${newRetry}/10`
          );
          await updateData({ retryCount: newRetry });
          window.location.reload();
        }, 35000);
      }
    } else if (
      isEnabled &&
      isMasterEnabled &&
      !isProcessing.current &&
      (activeScreen === "destino_servico" || activeScreen === "destino_fttx")
    ) {
      let targetUrl = "";
      if (data.servicoIdDestino) {
        targetUrl = `${DESTINO}/admin/servicos/internet/${data.servicoIdDestino}/?tab=1`;
      } else {
        const currentUrl = window.location.href;
        const baseUrl = currentUrl.split("?")[0];
        targetUrl = baseUrl + (baseUrl.endsWith("/") ? "?tab=1" : "/?tab=1");
      }

      if (
        targetUrl &&
        (lastRedirect.current.url !== targetUrl ||
          Date.now() - lastRedirect.current.time > 5000)
      ) {
        console.log(
          "[Sidebar] TL1 Concluído/Desnecessário. Indo para aba 1 verificar conexao..."
        );
        isProcessing.current = true;
        lastRedirect.current = { url: targetUrl, time: Date.now() };
        updateData({ checkOnlineStartTime: Date.now() });
        window.location.href = targetUrl;
      }
    }
  }
};
