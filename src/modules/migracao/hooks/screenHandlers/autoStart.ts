import { storage } from "../../../../lib/storage";
import { toast } from "../../../../lib/toast";
import { $, getServiceIssue } from "../../../../lib/domHelpers";
import { SELECTORS } from "../../../../lib/selectors";
import { setFlag, getFlag } from "../../../../lib/sessionFlags";
import type { ScreenHandler } from "./types";

export const handleAutoStart: ScreenHandler = async (ctx) => {
  const {
    data,
    setIsOffline,
    setIsMigrated,
    setStartMigrationCountdown,
    isProcessing,
    autoSkipOfflineAndMigrated,
    disableAutoStartTimer,
    queue,
    queueIndex,
    handleNextInQueue,
    automation,
    getMyQueueId,
    updateQueueStatus,
    lastFinishedUrl,
  } = ctx;

  if (
    ctx.screen !== "origem_servico" ||
    data.status !== "idle" ||
    isProcessing.current ||
    lastFinishedUrl.current === window.location.href
  ) {
    return;
  }

  const currentLogin = $(SELECTORS.origem.login)?.innerText.trim() || "";

  if (currentLogin.endsWith("1")) {
    if (!getFlag("loginWarned1")) {
      console.log(
        "[Sidebar] Login já termina com '1'. Ignorando automação total para segurança."
      );
      setFlag("loginWarned1", true);
      toast.warning("Automação pausada: Login já termina com '1'.", 5000);
    }
    return;
  }

  const checkResult = await storage.isAlreadyMigratedOrActive(currentLogin);
  if (checkResult.migrated) {
    if (!getFlag("duplicateMigratedWarned")) {
      setFlag("duplicateMigratedWarned", true);
      toast.warning(
        `Cliente "${currentLogin}" já consta como MIGRADO no histórico.`,
        8000
      );

      const searchId = await getMyQueueId();
      if (
        queue &&
        queue.length > 0 &&
        queueIndex < queue.length - 1 &&
        autoSkipOfflineAndMigrated
      ) {
        if (searchId) updateQueueStatus(searchId, "já migrado (pulo auto)");
        toast.info("Pulando para o próximo da fila...");
        setTimeout(() => handleNextInQueue(), 2000);
      } else if (searchId) {
        updateQueueStatus(searchId, "já migrado");
      }
    }
    return;
  }
  if (checkResult.active) {
    if (!getFlag("duplicateActiveWarned")) {
      setFlag("duplicateActiveWarned", true);
      toast.warning(
        `Cliente "${currentLogin}" já está sendo migrado em OUTRA ABA (Tab: ${checkResult.otherTabId}).`,
        8000
      );
    }
    return;
  }

  const serviceIssue = getServiceIssue(document);
  const stepsCount = (data.completedSteps || []).length;

  setIsOffline(serviceIssue === "offline");
  setIsMigrated(serviceIssue === "migrated");

  if (serviceIssue && data.status === "idle" && stepsCount === 0) {
    const isMigrated = serviceIssue === "migrated";
    if (!getFlag("serviceIssueWarned")) {
      console.log(
        `[Sidebar] Problema detectado: ${serviceIssue}. Cancelando automação automática.`
      );
      setFlag("serviceIssueWarned", true);

      const errorMsg = isMigrated ? "Cliente JÁ MIGRADO!" : "Cliente OFFLINE!";
      const statusStr = isMigrated
        ? "já migrado (skipado)"
        : "offline (skipado)";

      toast.error(errorMsg, 10000);

      const searchId = await getMyQueueId();
      if (
        queue &&
        queue.length > 0 &&
        queueIndex < queue.length - 1 &&
        autoSkipOfflineAndMigrated
      ) {
        if (searchId) updateQueueStatus(searchId, statusStr);
        toast.info(
          isMigrated
            ? "Pulando cliente já migrado..."
            : "Pulando cliente offline na fila...",
          3000
        );
        setTimeout(() => handleNextInQueue(), 2500);
      } else if (searchId) {
        await updateQueueStatus(searchId, statusStr);
      }
    }
    return;
  }

  if (disableAutoStartTimer) {
    console.log(
      "[Sidebar] Automação TOTAL: Timer desativado. Iniciando migração imediatamente..."
    );
    automation.handleStartMigration(false);
    return;
  }

  if (!getFlag("startMigrationTimerStarted")) {
    setFlag("startMigrationTimerStarted", Date.now());
    setStartMigrationCountdown(2);
  } else {
    const now = Date.now();
    const started = getFlag("startMigrationTimerStarted") || 0;
    const elapsed = Math.floor((now - started) / 1000);
    const remaining = Math.max(0, 2 - elapsed);

    setStartMigrationCountdown(remaining);

    if (remaining === 0 && !isProcessing.current) {
      setFlag("startMigrationTimerStarted", null);
      console.log(
        "[Sidebar] Automação TOTAL: Temporizador esgotado. Iniciando migração..."
      );
      automation.handleStartMigration(false);
    }
  }
};
