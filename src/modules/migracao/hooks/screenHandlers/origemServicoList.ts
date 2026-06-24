import { $$, getServiceIssue } from "../../../../lib/domHelpers";
import { toast } from "../../../../lib/toast";
import { getFlag, setFlag } from "../../../../lib/sessionFlags";
import type { ScreenHandler } from "./types";

export const handleOrigemServicoList: ScreenHandler = async (ctx) => {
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
  } = ctx;

  if (
    ctx.screen === "origem_servico_list" &&
    !isProcessing.current &&
    workMode === "migration"
  ) {
    const urlParams = new URLSearchParams(window.location.search);
    const shouldAutoEnter = urlParams.get("ext_auto_enter") === "true";
    const searchId =
      urlParams.get("id") || urlParams.get("contrato") || data.searchContractId;

    if (shouldAutoEnter || searchId) {
      const links = $$('a[href*="/admin/servicos/internet/"]');
      const detailLinks = links.filter((l) =>
        l.getAttribute("href")?.match(/\/internet\/\d+\//)
      );

      if (detailLinks.length === 1) {
        const targetLink = detailLinks[0];
        const row = targetLink.closest("tr");

        const serviceIssue = getServiceIssue(row);
        const stepsCount = (data.completedSteps || []).length;

        if (serviceIssue && data.status === "idle" && stepsCount === 0) {
          if (!getFlag("offlineWarnedList")) {
            const isMigrated = serviceIssue === "migrated";
            console.log(
              `[Sidebar] Cliente único encontrado na lista, mas está ${serviceIssue.toUpperCase()}. Ignorando auto-enter.`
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
                  ? "Cliente único encontrado, mas já está MIGRADO."
                  : "Cliente único encontrado, mas está OFFLINE."
              );
            }
          }
        } else {
          console.log(
            "[Sidebar] Resultado único encontrado após busca. Entrando automaticamente..."
          );
          isProcessing.current = true;
          targetLink.click();
        }
      } else if (detailLinks.length > 1 && searchId) {
        const exactMatch = detailLinks.find((l) =>
          l.getAttribute("href")?.includes(`/${searchId}/`)
        );
        if (exactMatch) {
          const row = exactMatch.closest("tr");
          const serviceIssue = getServiceIssue(row);
          const stepsCount = (data.completedSteps || []).length;

          if (serviceIssue && data.status === "idle" && stepsCount === 0) {
            if (!getFlag("offlineWarnedList")) {
              const isMigrated = serviceIssue === "migrated";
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
                    ? "Contrato encontrado, mas já está MIGRADO."
                    : "Contrato encontrado, mas está OFFLINE."
                );
              }
            }
          } else {
            console.log("[Sidebar] Resultado exato encontrado. Entrando...");
            isProcessing.current = true;
            exactMatch.click();
          }
        }
      }
    }
  }
};
