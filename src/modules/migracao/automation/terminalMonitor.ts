import { getTextDeep } from "../../../lib/domHelpers";

export interface TerminalAnalysis {
  bodyTextTerminal: string;
  hasOpticsData: boolean;
  hasTerminalError: boolean;
  hasCOMPLD: boolean;
}

export function checkIfHasOpticsPower(bodyText: string): boolean {
  const lowText = bodyText.toLowerCase();
  
  if (lowText.includes("compld")) return true;

  const lines = lowText.split("\n");
  for (const line of lines) {
    if (/\d+\/\d+\/\d+\/\d+(\/\d+)?/.test(line)) {
      // Check if it's the optics table data row with a valid negative signal level (e.g. -18.478)
      if (/-\d+(\.\d+)?/.test(line)) {
        return true;
      }
      // Check if it's the operational-data table data row where loss-of-signal is "no"
      // Row pattern usually: index | loss-of-signal | loss-of-ack | ...
      // e.g. 1/1/5/15/45    no             no          no ...
      // So we split by space/pipe and check if the second column is "no" and inactive (6th column) is "no"
      const columns = line.split(/[|\s]+/).map(c => c.trim()).filter(Boolean);
      if (columns.length >= 6) {
        if (columns[1] === "no" && columns[5] === "no") {
          return true;
        }
      }
    }
  }
  return false;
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

  const hasOpticsData = checkIfHasOpticsPower(bodyTextTerminal);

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

  const hasCOMPLD =
    (bodyTextTerminal.includes("COMPLD") ||
      bodyTextTerminal.includes("optics table") ||
      bodyTextTerminal.includes("operational-data table")) &&
    !hasTerminalError;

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
