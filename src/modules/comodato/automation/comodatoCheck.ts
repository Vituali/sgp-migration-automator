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

/**
 * Verifica se existe comodato lançado correspondente ao contrato de origem.
 *
 * Apenas match preciso é considerado (ID exato ou offset preferencial conhecido)
 * para evitar falsos positivos quando o cliente tem múltiplos contratos com IDs próximos.
 *
 * Exemplo: cliente com contratos 100 e 102. Contrato 102 tem comodato no .53 (ID 122581).
 * Ao processar contrato 100, diff = 122481 cairia na faixa [122400-122550] gerando falso positivo.
 * Com match preciso, verificamos se 122581 = 100 + 122479 (122579) → não → sem match. Correto.
 */
export function findComodatoByContractOffset(
  comodatos: ComodatoRaw[],
  origContractId: number,
  clientName?: string
): boolean {
  const activeComodatos = comodatos.filter((c) => {
    const status = (c.status || "").toUpperCase();
    return status.includes("ATIVO") || status === "";
  });

  if (activeComodatos.length === 0) {
    console.log(
      `[Comodato Check] Nenhum comodato ativo encontrado${clientName ? ` para ${clientName}` : ""}.`
    );
    return false;
  }

  for (const comodato of activeComodatos) {
    const destId = parseContractId(comodato.contrato);
    if (!destId) continue;

    // 1) Match exato: o campo "Contrato" pode armazenar o ID .35 diretamente
    if (destId === origContractId) {
      console.log(
        `[Comodato Check] Match exato (ID direto) para contrato ${origContractId}: comodato ${comodato.id}`
      );
      return true;
    }

    // 2) Match via offset preferencial conhecido
    for (const offset of KNOWN_OFFSETS) {
      if (destId === origContractId + offset) {
        console.log(
          `[Comodato Check] Match por offset +${offset} para contrato ${origContractId}: comodato ${comodato.id}`
        );
        return true;
      }
    }

    // 3) Log para debug
    const diff = destId - origContractId;
    console.log(
      `[Comodato Check] Comodato ID: ${comodato.id}, Contrato: ${destId}, Origem: ${origContractId}, Itens: ${comodato.itens}, Diff: ${diff} (ignorado - apenas match preciso)`
    );
  }

  return false;
}
