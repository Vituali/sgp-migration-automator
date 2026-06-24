import {
  $,
  $$,
  getServiceIssue,
  findContractLink,
} from "../../../../lib/domHelpers";
import { toast } from "../../../../lib/toast";
import { getFlag, setFlag } from "../../../../lib/sessionFlags";
import type { ScreenHandler } from "./types";

export const handleOrigemCliente: ScreenHandler = async (ctx) => {
  const {
    data,
    isProcessing,
    workMode,
    autoSkipOfflineAndMigrated,
    isFullyAutomatic,
    queue,
    queueIndex,
    handleNextInQueue,
    updateQueueStatus,
    isLinkedContractDetected,
    setIsLinkedContractDetected,
    isEnabled,
    isMasterEnabled,
    clearPolling,
  } = ctx;

  if (
    isEnabled &&
    isMasterEnabled &&
    ctx.screen === "origem_cliente" &&
    (data.completedSteps || []).includes("cancel_contract") &&
    !(data.completedSteps || []).includes("change_login") &&
    data.loginOriginal
  ) {
    const links = Array.from(
      document.querySelectorAll('a[href*="/admin/servicos/internet/"]')
    ) as HTMLElement[];
    const targetLink = findContractLink(links, data);

    if (targetLink) {
      const href = targetLink.getAttribute("href");
      if (href) {
        console.log(
          "[SGP] Redirecionando automaticamente para alterar login..."
        );
        window.location.href =
          href + (href.endsWith("/") ? "login/change/" : "/login/change/");
        clearPolling();
        return;
      }
    }
  }

  if (
    isEnabled &&
    isMasterEnabled &&
    ctx.screen === "origem_cliente" &&
    (data.completedSteps || []).includes("change_login") &&
    !(data.completedSteps || []).includes("deauth_onu") &&
    data.loginOriginal
  ) {
    const links = Array.from(
      document.querySelectorAll('a[href*="/admin/servicos/internet/"]')
    ) as HTMLElement[];
    const targetLink = findContractLink(links, data);

    if (targetLink) {
      const href = targetLink.getAttribute("href");
      if (href) {
        console.log("[SGP] Voltando para o contrato automaticamente...");
        window.location.href = href;
        clearPolling();
        return;
      }
    }
  }

  if (
    ctx.screen === "origem_cliente" &&
    !isProcessing.current &&
    workMode === "migration"
  ) {
    const urlParams = new URLSearchParams(window.location.search);
    const searchId =
      urlParams.get("id") || urlParams.get("contrato") || data.searchContractId;

    if (searchId) {
      const tabContratos = $('a#contratosdo, a[href="#contratos"]');
      if (tabContratos) {
        const li = tabContratos.closest("li");
        const isTabActive =
          li?.classList.contains("ui-tabs-active") ||
          li?.classList.contains("ui-state-active");

        if (!isTabActive) {
          console.log("[Sidebar] Clicando na aba Contratos...");
          tabContratos.click();
        } else {
          const rows = $$("#contratos table tbody tr, #contratos tbody tr");
          const targetRow = rows.find((row) => {
            const cells = Array.from(row.querySelectorAll("td"));
            return cells.some(
              (cell) => cell.textContent?.trim() === String(searchId)
            );
          });

          if (targetRow) {
            const hasLinkedContract =
              targetRow.textContent?.includes("Contrato:");
            if (hasLinkedContract) {
              if (!isLinkedContractDetected) setIsLinkedContractDetected(true);
              if (!getFlag("linkedWarned")) {
                setFlag("linkedWarned", true);
                toast.error(
                  "⚠️ ALERTA: Contrato VINCULADO detectado! Verifique antes de prosseguir.",
                  10000
                );
              }
              return;
            } else if (isLinkedContractDetected) {
              setIsLinkedContractDetected(false);
            }

            const serviceIssue = getServiceIssue(targetRow);
            const stepsCount = (data.completedSteps || []).length;

            if (serviceIssue && data.status === "idle" && stepsCount === 0) {
              if (!getFlag("offlineWarnedList")) {
                const isMigrated = serviceIssue === "migrated";
                console.log(
                  `[Sidebar] Contrato encontrado na tabela, mas está ${serviceIssue.toUpperCase()}. Ignorando auto-enter.`
                );
                setFlag("offlineWarnedList", true);
                const statusStr = isMigrated
                  ? "já migrado (skipado)"
                  : "offline (skipado)";
                if (searchId) await updateQueueStatus(searchId, statusStr);

                if (
                  autoSkipOfflineAndMigrated &&
                  isFullyAutomatic &&
                  queue &&
                  queueIndex < queue.length - 1
                ) {
                  toast.info(
                    isMigrated
                      ? "Pulando cliente já migrado..."
                      : "Pulando cliente offline na fila...",
                    2000
                  );
                  setTimeout(handleNextInQueue, 1500);
                } else {
                  toast.warning(
                    isMigrated
                      ? "Contrato encontrado, mas já está MIGRADO no servidor .35."
                      : "Contrato encontrado, mas está OFFLINE no servidor .35."
                  );
                }
              }
            } else {
              const link = targetRow.querySelector(
                'a[href*="/admin/servicos/internet/"]'
              ) as HTMLElement;
              if (link) {
                console.log(
                  "[Sidebar] Contrato encontrado na tabela. Acessando serviço..."
                );
                isProcessing.current = true;
                link.click();
              }
            }
          }
        }
      }
    }
  }
};
