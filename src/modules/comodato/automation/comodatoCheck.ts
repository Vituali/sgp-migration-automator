export interface ComodatoRaw {
  id: string;
  contrato: string;
}

export function findComodatoByContractOffset(
  comodatos: ComodatoRaw[],
  origContractId: number
): boolean {
  return comodatos.some((comodato) => {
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
      `[Comodato Check] Comodato ID: ${comodato.id}, Contrato: ${destContractId}, Origem: ${origContractId}, Diff: ${diff}, Match: ${isMatch}`
    );
    return isMatch;
  });
}
