export function getClientIdFromPage(): string | null {
  const match = window.location.pathname.match(/\/cliente\/(\d+)/);
  return match?.[1] || null;
}

export function getContractIdFromPage(): string | undefined {
  const match = window.location.pathname.match(/\/contrato\/(\d+)/);
  return match?.[1] || undefined;
}

export function getDialogContractId(): string | undefined {
  const dialogLink = document.querySelector('a[id^="dialog_status_link_"]');
  if (dialogLink) {
    return dialogLink.getAttribute("data-id") || undefined;
  }
  return undefined;
}

/**
 * Extrai a data mais recente encontrada no texto (dd/mm/aaaa, dd/mm/aa ou aaaa-mm-dd).
 * Retorna timestamp em ms ou null quando nenhuma data é localizável.
 */
export function extractDateFromText(text: string): number | null {
  const matches = text.match(/\d{1,2}\/\d{1,2}\/\d{2,4}|\d{4}-\d{1,2}-\d{1,2}/g);
  if (!matches) return null;

  let latest: number | null = null;
  for (const m of matches) {
    let ts: number;
    if (m.includes("/")) {
      const [d, mo, y] = m.split("/").map(Number);
      const year = y < 100 ? 2000 + y : y;
      ts = new Date(year, mo - 1, d).getTime();
    } else {
      ts = new Date(m).getTime();
    }
    if (!Number.isNaN(ts) && (latest === null || ts > latest)) latest = ts;
  }
  return latest;
}

/**
 * Escolhe o candidato mais recente (por data). Sem datas, mantém o primeiro
 * da ordem de leitura. Usado para desempate de múltiplos comodatos/roteadores.
 */
export function pickBestCandidate<T extends { date: number | null }>(candidates: T[]): T {
  const dated = candidates.filter((c) => c.date !== null) as (T & {
    date: number;
  })[];
  if (dated.length > 0) {
    dated.sort((a, b) => b.date - a.date);
    return dated[0];
  }
  return candidates[0];
}

/**
 * Limpa as chaves de sessão do fluxo de comodato (evita resíduos ao trocar
 * de contrato em lote). Se contractId for informado, remove também as chaves
 * específicas daquele contrato.
 */
export function clearComodatoSessionKeys(contractId?: string | null): void {
  sessionStorage.removeItem("comodato_active_contract_id");
  sessionStorage.removeItem("comodato_saved_contract_id");
  if (contractId) {
    sessionStorage.removeItem(`comodato_already_checked_${contractId}`);
    sessionStorage.removeItem(`comodato_vendas_clicked_${contractId}`);
    sessionStorage.removeItem(`comodato_auto_finished_${contractId}`);
  }
}
