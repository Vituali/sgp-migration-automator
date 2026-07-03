import { getSessionToken } from "../sessionFlags";
import { storage } from "../storage";
import { toast } from "../toast";

export async function clickOrSimulate(
  el: HTMLElement | HTMLInputElement | null,
  actionName: string,
  selector?: string,
  isMasterEnabled?: boolean
) {
  if (!el) return;

  let masterOff = isMasterEnabled === false;

  if (isMasterEnabled === undefined) {
    const settings = await storage.getUiSettings();
    masterOff = settings.isMasterEnabled === false;
  }

  if (masterOff) {
    console.log(`[SGP] Clique ignorado (Extensão MASTER OFF): ${actionName}`);
    return;
  }

  const settings = await storage.getUiSettings();
  if (settings.isSimulationMode) {
    console.log(`[SIMULAÇÃO] Clique bloqueado: ${actionName}`);
    toast.info(`[MODO SIMULAÇÃO] Clique evitado: ${actionName}`, 4000);
    const htmlEl = el as HTMLElement;
    htmlEl.style.outline = "4px solid var(--sgp-error)";
    htmlEl.style.boxShadow =
      "0 0 20px var(--sgp-error), inset 0 0 10px var(--sgp-error)";
    htmlEl.style.transition = "all 0.3s ease";
    return;
  }

  const href = (el as HTMLAnchorElement).href || "";
  const hasOnclick = el.hasAttribute("onclick");

  const t0 = Date.now();
  let usedMainWorld = false;

  if (selector && (href.startsWith("javascript:") || hasOnclick)) {
    usedMainWorld = true;
    console.log(
      `[SGP] Ignorando CSP: Clicando via Main World em: ${actionName}`
    );
    const sgpToken = getSessionToken() || "";
    window.dispatchEvent(
      new CustomEvent("SGP_CLICK_ELEMENT", { detail: { selector, sgpToken } })
    );
  } else {
    console.log(`[SGP] Executando click direto: ${actionName}`);
    el.click();
  }

  const duration = Date.now() - t0;
  console.log(
    `[SGP] Duração do método clickOrSimulate para '${actionName}': ${duration}ms (mainWorld: ${usedMainWorld})`
  );
}

export async function clickInMainWorld(
  el: HTMLElement | null,
  selector?: string
) {
  if (!el) return;
  if (selector) {
    console.log(`[SGP] Forçando clique via Main World em: ${selector}`);
    const sgpToken = getSessionToken() || "";
    window.dispatchEvent(
      new CustomEvent("SGP_CLICK_ELEMENT", { detail: { selector, sgpToken } })
    );
    return;
  }
  return clickOrSimulate(el, "Clique Manual/Automático", selector);
}
