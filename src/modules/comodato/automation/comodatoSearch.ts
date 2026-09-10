import { cleanDocument, extractDocument } from "../../../lib/cpfCnpj";
import { sgp } from "../../../lib/sgp";

export function extractSearchTerm(documentoCliente?: string, loginOriginal?: string): string {
  const rawDoc = (documentoCliente || "").trim();
  const rawLogin = (loginOriginal || "").trim();

  const doc = extractDocument(rawDoc);
  if (doc) {
    return doc;
  }

  const cleaned = cleanDocument(rawDoc);
  if (cleaned.length >= 11 && /^\d+$/.test(cleaned)) {
    return cleaned;
  }

  if (rawLogin) {
    return rawLogin.split(/\s+/)[0].replace(/[:]/g, "").trim();
  }

  return "";
}

export async function searchClienteDestino(
  search: string,
  baseUrl: string,
  options?: {
    clienteIdOrigem?: string;
    contratoIdOrigem?: string;
    nomeCliente?: string;
    documentoCliente?: string;
  }
): Promise<string | null> {
  const { clienteIdOrigem, contratoIdOrigem, nomeCliente, documentoCliente } = options || {};
  const origClientId = Number(clienteIdOrigem);
  const origContractId = Number(contratoIdOrigem);

  // Contrato antigo (ID < 20500): cálculo (+119899) funciona em 100% dos casos
  if (clienteIdOrigem && !Number.isNaN(origClientId) && contratoIdOrigem && !Number.isNaN(origContractId) && origContractId < 20500) {
    console.log(`[Comodato Search] Cliente destino calculado via offset +119899: ${origClientId + 119899}`);
    return String(origClientId + 119899);
  }

  // Contrato recente (ID >= 20500): busca via autocomplete
  try {
    const targetClientId = await sgp.findClientViaAutocomplete(search, baseUrl, nomeCliente, documentoCliente);
    if (targetClientId) {
      console.log(`[Comodato Search] Cliente destino encontrado via autocomplete: ${targetClientId}`);
      return targetClientId;
    }
  } catch (err) {
    console.error("[Comodato Search] Erro no autocomplete:", err);
  }

  // Fallback: cálculo via offset
  if (clienteIdOrigem && !Number.isNaN(origClientId)) {
    console.log(`[Comodato Search] Fallback para offset +119899: ${origClientId + 119899}`);
    return String(origClientId + 119899);
  }

  return null;
}
