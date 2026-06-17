import { getServiceIssue } from "../../../lib/domHelpers";
import type { ServiceIssue } from "../../../lib/domHelpers";

export function tryAutoEnterContractInList(searchId: string): {
  entered: boolean;
  issue: ServiceIssue;
} {
  const links = Array.from(
    document.querySelectorAll('a[href*="/admin/servicos/internet/"]')
  ) as HTMLElement[];
  const detailLinks = links.filter((l) =>
    l.getAttribute("href")?.match(/\/internet\/\d+\//)
  );

  if (detailLinks.length === 1) {
    const row = detailLinks[0].closest("tr");
    const issue = getServiceIssue(row);
    if (issue) {
      return { entered: false, issue };
    }
    detailLinks[0].click();
    return { entered: true, issue: null };
  }

  if (detailLinks.length > 1 && searchId) {
    const exactMatch = detailLinks.find((l) =>
      l.getAttribute("href")?.includes(`/${searchId}/`)
    );
    if (exactMatch) {
      const row = exactMatch.closest("tr");
      const issue = getServiceIssue(row);
      if (issue) {
        return { entered: false, issue };
      }
      exactMatch.click();
      return { entered: true, issue: null };
    }
  }

  return { entered: false, issue: null };
}

export function tryAutoClickContratoTab(): boolean {
  const tabContratos = document.querySelector(
    'a#contratosdo, a[href="#contratos"]'
  ) as HTMLElement;
  if (!tabContratos) return false;

  const li = tabContratos.closest("li");
  const isTabActive =
    li?.classList.contains("ui-tabs-active") ||
    li?.classList.contains("ui-state-active");

  if (!isTabActive) {
    tabContratos.click();
    return true;
  }
  return false;
}

export function tryFindAndEnterContract(searchId: string): {
  found: boolean;
  entered: boolean;
  issue: ServiceIssue;
  isLinked: boolean;
} {
  const rows = Array.from(
    document.querySelectorAll("#contratos table tbody tr, #contratos tbody tr")
  ) as HTMLElement[];
  const targetRow = rows.find((row) => {
    const cells = Array.from(row.querySelectorAll("td"));
    return cells.some((cell) => cell.textContent?.trim() === String(searchId));
  });

  if (!targetRow) {
    return { found: false, entered: false, issue: null, isLinked: false };
  }

  const isLinked = targetRow.textContent?.includes("Contrato:") ?? false;
  if (isLinked) {
    return { found: true, entered: false, issue: null, isLinked: true };
  }

  const issue = getServiceIssue(targetRow);
  if (issue) {
    return { found: true, entered: false, issue, isLinked: false };
  }

  const link = targetRow.querySelector(
    'a[href*="/admin/servicos/internet/"]'
  ) as HTMLElement;
  if (link) {
    link.click();
    return { found: true, entered: true, issue: null, isLinked: false };
  }

  return { found: true, entered: false, issue: null, isLinked: false };
}
