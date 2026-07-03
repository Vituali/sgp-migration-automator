import type { MigrationData } from "../../../types/migration";

const KNOWN_OFFSETS = [121881, 121896, 122479, 126857] as const;

export interface ComodatoRaw {
  id: string;
  status: string;
  itens: string;
  contrato: string;
}

function parseContractId(raw: string): number {
  return Number((raw || "").replace(/\D/g, ""));
}

function extractSerialFromItens(itens: string): string {
  const cleaned = (itens || "").toUpperCase().replace(/\s+/g, " ");
  const knownPrefixes = ["ALCL", "NBEL", "FHTT"];
  for (const prefix of knownPrefixes) {
    const idx = cleaned.indexOf(prefix);
    if (idx !== -1) {
      const end = cleaned.indexOf(" ", idx);
      return end === -1 ? cleaned.slice(idx) : cleaned.slice(idx, end);
    }
  }
  return "";
}

const STATUS_PRIORITY: Record<string, number> = {
  ATIVO: 0,
  FINALIZADO: 1,
  ABERTO: 2,
  CADASTRADO: 3,
};

function statusPriority(status: string): number {
  const key = (status || "").toUpperCase().trim();
  return key in STATUS_PRIORITY ? STATUS_PRIORITY[key] : 99;
}

/**
 * Procura comodatos existentes que correspondam ao contrato de origem via:
 * 1) Match exato do ID do contrato
 * 2) Match via offset preferencial conhecido
 *
 * Quando múltiplos comodatos correspondem ao mesmo contrato (ex: um "Ativo"
 * e um "Aberto" para o mesmo contrato), retorna o de maior prioridade:
 * ATIVO > FINALIZADO > ABERTO > CADASTRADO > outros
 */
export function findComodatoByContractOffset(
  comodatos: ComodatoRaw[],
  origContractId: number,
  clientName?: string
): ComodatoRaw | null {
  const matched: ComodatoRaw[] = [];

  for (const comodato of comodatos) {
    const destId = parseContractId(comodato.contrato);
    if (!destId) continue;

    if (destId === origContractId) {
      matched.push(comodato);
      continue;
    }

    for (const offset of KNOWN_OFFSETS) {
      if (destId === origContractId + offset) {
        matched.push(comodato);
        break;
      }
    }
  }

  if (matched.length === 0) {
    console.log(
      `[Comodato Check] Nenhum match para contrato ${origContractId}${clientName ? ` (${clientName})` : ""} entre ${comodatos.length} comodato(s).`
    );
    return null;
  }

  matched.sort((a, b) => statusPriority(a.status) - statusPriority(b.status));

  console.log(
    `[Comodato Check] ${matched.length} match(es) para contrato ${origContractId}. Retornando (status: ${matched[0].status}): comodato ${matched[0].id}, itens: ${matched[0].itens}`
  );
  if (matched.length > 1) {
    console.log(
      `[Comodato Check] Demais matches:`,
      matched
        .slice(1)
        .map((c) => `ID ${c.id} (${c.status})`)
        .join(", ")
    );
  }

  return matched[0];
}

/**
 * Compara os itens do comodato existente com o equipamento sugerido
 * para verificar se há correspondência.
 */
export function doesComodatoMatchSuggestion(
  comodato: ComodatoRaw,
  suggestedEquipment: MigrationData["suggestedEquipment"]
): { matches: boolean; details: string } {
  const itens = (comodato.itens || "").toUpperCase();
  if (!suggestedEquipment) {
    return { matches: false, details: "Sem palpite para comparar" };
  }

  const label = (suggestedEquipment.label || "").toUpperCase();
  const serial = extractSerialFromItens(comodato.itens);
  const suggestionSerial = (suggestedEquipment.serial || "").toUpperCase();

  const matchesItem =
    itens.includes("ALUG") ||
    itens.includes("COMODATO") ||
    itens.includes(label.slice(0, 8));
  const matchesSerial = !!(
    suggestionSerial &&
    serial &&
    serial === suggestionSerial
  );

  return {
    matches: matchesItem || matchesSerial,
    details: `Itens: ${comodato.itens} | Status: ${comodato.status}`,
  };
}
