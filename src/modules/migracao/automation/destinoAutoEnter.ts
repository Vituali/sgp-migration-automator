import { findContractLink } from "../../../lib/domHelpers";
import { sgp } from "../../../lib/sgp";
import type { MigrationData } from "../../../types/migration";

export function getDestinoLinkSelectors(): string[] {
  return [
    'a[href*="/admin/servicos/internet/"]',
    'a[href*="/admin/servicos/internet/detail/"]',
    'a[href*="/admin/contrato/"]',
    'a[href*="/admin/cadastro/contrato/"]',
    'a[href*="/admin/cliente/"]',
    'a[href*="/admin/cadastro/cliente/"]',
  ];
}

export function collectDestinoLinks(linkSelectors: string[]): HTMLElement[] {
  let allLinks: HTMLElement[] = [];
  for (const selector of linkSelectors) {
    const found = Array.from(
      document.querySelectorAll(selector)
    ) as HTMLElement[];
    if (found.length > 0) {
      allLinks = [...allLinks, ...found];
    }
  }

  const seenHrefs = new Set<string>();
  return allLinks.filter((link) => {
    const href = link.getAttribute("href");
    if (!href || seenHrefs.has(href)) return false;
    if (
      href.includes("/status/add/") ||
      href.includes("/change/") ||
      href.includes("/delete/") ||
      href.includes("/deauth/")
    )
      return false;
    seenHrefs.add(href);
    return true;
  });
}

export function tryEnterContractInDestino(data: MigrationData): {
  found: boolean;
  entered: boolean;
} {
  const linkSelectors = getDestinoLinkSelectors();
  const links = collectDestinoLinks(linkSelectors);
  const targetLink = findContractLink(links, data);

  if (!targetLink) {
    return { found: false, entered: false };
  }

  const href = targetLink.getAttribute("href");
  if (href && !href.startsWith("javascript:")) {
    window.location.href = href;
  } else {
    const selector = targetLink.id
      ? `#${targetLink.id}`
      : 'a[href*="/admin/servicos/internet/"]';
    sgp.clickInMainWorld(targetLink, selector);
  }

  return { found: true, entered: true };
}
