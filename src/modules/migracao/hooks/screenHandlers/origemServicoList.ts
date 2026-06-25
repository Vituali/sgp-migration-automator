import {
  $$,
  getServiceIssue,
  skipServiceContract,
} from "../../../../lib/domHelpers";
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
    const searchId: string | null =
      urlParams.get("id") ||
      urlParams.get("contrato") ||
      data.searchContractId ||
      null;

    if (shouldAutoEnter || searchId) {
      const links = $$('a[href*="/admin/servicos/internet/"]');
      const detailLinks = links.filter((l) =>
        l.getAttribute("href")?.match(/\/internet\/\d+\//)
      );

      if (detailLinks.length === 1) {
        const targetLink = detailLinks[0];
        const row = targetLink.closest("tr");

        const serviceIssue = getServiceIssue(row);

        if (
          serviceIssue &&
          data.status === "idle" &&
          (data.completedSteps || []).length === 0
        ) {
          if (!getFlag("offlineWarnedList")) {
            setFlag("offlineWarnedList", true);
            const isMigrated = serviceIssue === "migrated";
            console.log(
              `[Sidebar] Único resultado, mas ${isMigrated ? "migrado" : "offline"}. Ignorando.`
            );
            toast.warning(isMigrated ? "Já MIGRADO." : "OFFLINE.");
            await skipServiceContract(serviceIssue, {
              searchId,
              autoSkip: autoSkipOfflineAndMigrated,
              isFullAuto: isFullyAutomatic,
              hasNext: !!(queue && queueIndex < queue.length - 1),
              updateQueueStatus,
              handleNextInQueue,
            });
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

          if (
            serviceIssue &&
            data.status === "idle" &&
            (data.completedSteps || []).length === 0
          ) {
            if (!getFlag("offlineWarnedList")) {
              setFlag("offlineWarnedList", true);
              const isMigrated = serviceIssue === "migrated";
              console.log(
                `[Sidebar] Match exato, mas ${isMigrated ? "migrado" : "offline"}. Ignorando.`
              );
              toast.warning(isMigrated ? "Já MIGRADO." : "OFFLINE.");
              await skipServiceContract(serviceIssue, {
                searchId,
                autoSkip: autoSkipOfflineAndMigrated,
                isFullAuto: isFullyAutomatic,
                hasNext: !!(queue && queueIndex < queue.length - 1),
                updateQueueStatus,
                handleNextInQueue,
              });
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
