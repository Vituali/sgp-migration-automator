import { findContractLink } from "../../../../lib/domHelpers";
import { sgp } from "../../../../lib/sgp";
import type { ScreenHandler } from "./types";

export const handleDestinoClientList: ScreenHandler = async (ctx) => {
  const { data, isProcessing } = ctx;

  if (
    (ctx.screen === "destino_cliente_list" ||
      ctx.screen === "destino_cliente") &&
    data.loginOriginal
  ) {
    if (
      !isProcessing.current &&
      !(data.completedSteps || []).includes("auth_onu")
    ) {
      console.log("[Sidebar] Tentando entrar no contrato no destino...");
      const linkSelectors = [
        'a[href*="/admin/servicos/internet/"]',
        'a[href*="/admin/servicos/internet/detail/"]',
        'a[href*="/admin/contrato/"]',
        'a[href*="/admin/cadastro/contrato/"]',
        'a[href*="/admin/cliente/"]',
        'a[href*="/admin/cadastro/cliente/"]',
      ];

      const selectorString = linkSelectors.join(", ");
      const allLinks = Array.from(
        document.querySelectorAll(selectorString)
      ) as HTMLElement[];

      const links = allLinks.filter((link) => {
        const href = link.getAttribute("href");
        if (!href) return false;
        if (
          href.includes("/status/add/") ||
          href.includes("/change/") ||
          href.includes("/delete/") ||
          href.includes("/deauth/")
        )
          return false;
        return true;
      });

      const targetLink = findContractLink(links, data);

      if (targetLink) {
        console.log("[SGP] Alvo encontrado para redirecionamento automático!");
        isProcessing.current = true;

        const href = targetLink.getAttribute("href");
        if (href && !href.startsWith("javascript:")) {
          console.log("[SGP] Redirecionando automaticamente para:", href);
          window.location.href = href;
        } else {
          console.log("[SGP] Alvo possui link javascript. Usando ponte...");
          const selector = targetLink.id
            ? `#${targetLink.id}`
            : 'a[href*="/admin/servicos/internet/"]';
          sgp.clickInMainWorld(targetLink, selector);
        }
      }
    }
  }
};
