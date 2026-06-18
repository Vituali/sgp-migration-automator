export interface ComodatoRaw {
  id: string;
  status: string;
  itens: string;
  contrato: string;
}

export function findComodatoByContractOffset(
  comodatos: ComodatoRaw[],
  origContractId: number,
  clientName?: string
): boolean {
  // Filtra apenas comodatos com status ativo
  const activeComodatos = comodatos.filter((c) => {
    const status = (c.status || "").toUpperCase();
    return status.includes("ATIVO") || status === "";
  });

  if (activeComodatos.length === 0) {
    console.log(
      `[Comodato Check] Nenhum comodato ativo encontrado para o cliente${clientName ? ` ${clientName}` : ""}.`
    );
  }

  return activeComodatos.some((comodato) => {
    const contractVal = String(comodato.contrato || "").trim();
    const destContractId = Number(contractVal.replace(/\D/g, ""));
    if (isNaN(destContractId)) return false;

    const diff = destContractId - origContractId;
    const isMatch =
      (diff >= 121850 && diff <= 121950) ||
      (diff >= 122400 && diff <= 122550) ||
      (diff >= 126800 && diff <= 126950) ||
      destContractId === origContractId;

    console.log(
      `[Comodato Check] Comodato ID: ${comodato.id}, Contrato: ${destContractId}, Origem: ${origContractId}, Itens: ${comodato.itens}, Diff: ${diff}, Match: ${isMatch}`
    );
    return isMatch;
  });
}
