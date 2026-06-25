import { $$, getTextDeep } from "../../../../lib/domHelpers";
import { getFlag, setFlag } from "../../../../lib/sessionFlags";
import { checkIfHasOpticsPower } from "../../automation";
import { logger } from "../../../../lib/logger";
import { toast } from "../../../../lib/toast";
import { DESTINO } from "../../../../lib/constants";
import { sgp } from "../../../../lib/sgp";
import type { StepId } from "../../../../types/migration";
import type { ScreenHandler } from "./types";

export const handleTl1Terminal: ScreenHandler = async (ctx) => {
  const {
    isEnabled,
    isMasterEnabled,
    data,
    updateData,
    screen,
    isFullyAutomatic,
    setRefreshCountdown,
    setHasTerminalError,
    setHasOpticsData,
    isProcessing,
  } = ctx;

  if (screen === "destino_onu_tl1" || screen === "destino_fttx") {
    let deepText = getTextDeep(document.body);
    try {
      $$<HTMLIFrameElement>("iframe").forEach((f) => {
        try {
          const doc = f.contentDocument || f.contentWindow?.document;
          if (doc) deepText += " " + getTextDeep(doc.body);
        } catch {
          logger.warn("iframe access error (cross-origin)");
        }
      });
    } catch {
      logger.warn("iframe iteration error");
    }

    const bodyTextTerminal = deepText;
    const lowText = bodyTextTerminal.toLowerCase();
    const tl1Done = (data.completedSteps || []).includes("tl1");
    const hasOpticsData_val = checkIfHasOpticsPower(bodyTextTerminal);

    let hasTerminalError_local = false;
    const terminalBlocks = lowText.split(";");
    for (const block of terminalBlocks) {
      const hasBlockError =
        block.includes("deny") ||
        block.includes("sarb") ||
        block.includes("plna") ||
        block.includes("ipms") ||
        block.includes("sares") ||
        block.includes("eof") ||
        block.includes("falha");

      if (hasBlockError) {
        if (
          block.includes("channel") ||
          block.includes("already exists") ||
          block.includes("ieae")
        ) {
          console.log(
            "[Sidebar] Ignorando erro não-crítico (canal ou já cadastrado):",
            block.trim()
          );
          continue;
        }
        hasTerminalError_local = true;
        break;
      }
    }

    setHasTerminalError(hasTerminalError_local);
    setHasOpticsData(hasOpticsData_val);

    // Ir para o terminal TL1 quando estiver na tela FTTx após auth_onu
    if (
      screen === "destino_fttx" &&
      isEnabled &&
      isMasterEnabled &&
      isFullyAutomatic &&
      (data.completedSteps || []).includes("auth_onu") &&
      !(data.completedSteps || []).includes("tl1")
    ) {
      if (getFlag("navigatingToTl1")) {
        return;
      }

      // Estratégia 1: extrair ID da ONU da URL direta (/network/onu/<ID>/detail/)
      const onuMatch = window.location.pathname.match(
        /\/admin\/network\/onu\/(\d+)\//
      );

      if (onuMatch?.[1]) {
        setFlag("navigatingToTl1", true);
        console.log(
          "[Sidebar] Navegando para o terminal TL1 após provisionamento..."
        );
        window.location.href = `${DESTINO}/admin/network/onu/${onuMatch[1]}/tl1/cmd/`;
        return;
      }

      // Estratégia 2: extrair ID do link TL1 presente no DOM da aba FTTx
      const tl1LinkEl = document.querySelector(
        'a[href*="/tl1/cmd/"]'
      ) as HTMLAnchorElement | null;

      if (tl1LinkEl) {
        const tl1HrefMatch = tl1LinkEl
          .getAttribute("href")
          ?.match(/\/admin\/network\/onu\/(\d+)\//);

        if (tl1HrefMatch?.[1]) {
          setFlag("navigatingToTl1", true);
          console.log(
            "[Sidebar] Navegando para o terminal TL1 via link DOM (aba FTTx)..."
          );
          window.location.href = `${DESTINO}/admin/network/onu/${tl1HrefMatch[1]}/tl1/cmd/`;
          return;
        }

        // Estratégia 3: clicar no link diretamente se o href já for absoluto
        setFlag("navigatingToTl1", true);
        console.log(
          "[Sidebar] Clicando no botão TL1 encontrado no DOM (aba FTTx)..."
        );
        tl1LinkEl.setAttribute("target", "_self");
        tl1LinkEl.click();
        return;
      }

      console.warn(
        "[Sidebar] Não foi possível encontrar o ID da ONU para navegar ao TL1. URL:",
        window.location.href
      );
    }

    // Auto-refresh da tela FTTx enquanto aguarda potência
    if (
      screen === "destino_fttx" &&
      isEnabled &&
      isMasterEnabled &&
      !(data.completedSteps || []).includes("tl1")
    ) {
      if (!hasOpticsData_val) {
        if (!getFlag("fttxTimerStarted") && isFullyAutomatic) {
          setFlag("fttxTimerStarted", Date.now());
          console.log(
            "[Sidebar] Aguardando potência ONU. Auto-refresh em 15s..."
          );
        }
        if (getFlag("fttxTimerStarted")) {
          const elapsed = Math.floor(
            (Date.now() - getFlag("fttxTimerStarted")!) / 1000
          );
          const remaining = Math.max(0, 15 - elapsed);
          setRefreshCountdown(remaining);

          if (elapsed >= 15) {
            console.log(
              "[Sidebar] Auto-refresh FTTx: recarregando para verificar potência..."
            );
            setFlag("fttxTimerStarted", null);
            window.location.reload();
          }
        }
      } else if (getFlag("fttxTimerStarted")) {
        setFlag("fttxTimerStarted", null);
        setRefreshCountdown(0);
      }
    }

    // Refresh countdown para o terminal TL1 (manual)
    if (screen === "destino_onu_tl1") {
      const tl1Timer = getFlag("tl1TimerStarted");
      if (tl1Timer) {
        const tl1Elapsed = Math.floor((Date.now() - tl1Timer) / 1000);
        const tl1Remaining = Math.max(0, 8 - tl1Elapsed);
        setRefreshCountdown(tl1Remaining);

        if (tl1Elapsed >= 8) {
          setFlag("tl1TimerStarted", null);
          window.location.reload();
        }
      }
    }

    if (screen === "destino_onu_tl1" && !tl1Done) {
      if (!getFlag("tl1SendTriggered") && !isProcessing.current) {
        setFlag("tl1SendTriggered", true);
        console.log("[Sidebar] TL1: Executando comando no terminal...");
        await sgp.sendTl1();
      }

      const hasCOMPLD =
        (bodyTextTerminal.includes("COMPLD") ||
          bodyTextTerminal.includes("optics table") ||
          bodyTextTerminal.includes("operational-data table")) &&
        !hasTerminalError_local;

      if (
        hasCOMPLD &&
        (data.status === "destino_provisionando" ||
          data.status === "destino_ready")
      ) {
        setFlag("tl1ErrorRefreshAttempted", false);
        console.log(
          "[Sidebar] TL1: COMPLD ou tabelas detectadas. Marcando passo como concluído..."
        );
        const newSteps = Array.from(
          new Set([...(data.completedSteps || []), "tl1"])
        ) as StepId[];
        await updateData({ completedSteps: newSteps });

        if (isEnabled && isMasterEnabled && isFullyAutomatic) {
          toast.success("✅ TL1 concluído! Verificando conexão...", 5000);
          const serviceId = data.servicoIdDestino;
          if (serviceId) {
            window.location.href = `${DESTINO}/admin/servicos/internet/${serviceId}/?tab=1`;
          } else {
            window.history.back();
          }
        } else {
          toast.success("✅ TL1 concluído!", 5000);
        }
      }

      if (hasTerminalError_local && !hasCOMPLD) {
        if (isEnabled && isMasterEnabled && isFullyAutomatic) {
          if (
            !isProcessing.current &&
            !getFlag("tl1ErrorRefreshScheduled") &&
            !getFlag("tl1ErrorRefreshAttempted")
          ) {
            setFlag("tl1ErrorRefreshScheduled", true);
            setFlag("tl1ErrorRefreshAttempted", true);
            console.log(
              "[Sidebar] TL1: Erro detectado (Fase de Testes). Recarregando terminal em 8s..."
            );
            toast.warning(
              "⚠️ Terminal TL1 retornou erro (Fase de Testes). Recarregando em 8s...",
              8000
            );
            setTimeout(() => {
              window.location.reload();
            }, 8000);
          } else if (
            getFlag("tl1ErrorRefreshAttempted") &&
            !getFlag("tl1ErrorRefreshScheduled")
          ) {
            toast.error(
              "❌ Terminal TL1: erro persistiu após reload (Fase de Testes). Verifique manualmente.",
              0
            );
          }
        } else {
          if (!getFlag("tl1ManualErrorToastShown")) {
            setFlag("tl1ManualErrorToastShown", true);
            toast.error(
              "⚠️ Terminal TL1 retornou erro (Fase de Testes). Verifique manualmente.",
              5000
            );
          }
        }
      }
    }
  }

  if (screen !== "destino_onu_tl1") {
    setFlag("tl1ErrorRefreshScheduled", false);
    setFlag("tl1ErrorRefreshAttempted", false);
    setFlag("tl1ManualErrorToastShown", false);
    if (getFlag("tl1TimerStarted")) {
      setFlag("tl1TimerStarted", null);
      setRefreshCountdown(0);
    }
  }
};
