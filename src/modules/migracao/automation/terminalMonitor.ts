import { getTextDeep } from "../../../lib/domHelpers";

export interface TerminalAnalysis {
  bodyTextTerminal: string;
  hasOpticsData: boolean;
  hasTerminalError: boolean;
  hasCOMPLD: boolean;
}

export function analyzeTerminal(): TerminalAnalysis {
  let deepText = getTextDeep(document.body);
  try {
    document.querySelectorAll("iframe").forEach((f) => {
      try {
        const doc = f.contentDocument || f.contentWindow?.document;
        if (doc) deepText += " " + getTextDeep(doc.body);
      } catch {
        // cross-origin iframe
      }
    });
  } catch {
    // segurança
  }

  const bodyTextTerminal = deepText;
  const lowText = bodyTextTerminal.toLowerCase();

  const hasOpticsData =
    bodyTextTerminal.includes("optics table") ||
    bodyTextTerminal.includes("rx-signal-level") ||
    bodyTextTerminal.includes("optics count") ||
    bodyTextTerminal.includes("operational-data table") ||
    bodyTextTerminal.includes("ont-olt-distance") ||
    bodyTextTerminal.includes("COMPLD");

  let hasTerminalError = false;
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
      hasTerminalError = true;
      break;
    }
  }

  const hasCOMPLD = bodyTextTerminal.includes("COMPLD") && !hasTerminalError;

  return { bodyTextTerminal, hasOpticsData, hasTerminalError, hasCOMPLD };
}

export function navigateToServiceInfo(servicoIdDestino: string) {
  if (servicoIdDestino) {
    window.location.href = `http://201.158.20.53:8000/admin/servicos/internet/${servicoIdDestino}/?tab=1`;
  } else {
    window.history.back();
  }
}

export function navigateToTab0(servicoIdDestino: string) {
  window.location.href = `http://201.158.20.53:8000/admin/servicos/internet/${servicoIdDestino}/?tab=0`;
}

export function getDestinoServiceIdFromUrl(): string {
  const pathSegments = window.location.pathname.split("/");
  const internetIdx = pathSegments.indexOf("internet");
  return internetIdx !== -1 ? pathSegments[internetIdx + 1] : "";
}
