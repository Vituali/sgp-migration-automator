import type {
  BackgroundRequest,
  BackgroundResponse,
} from "../../types/messages";
export async function checkExistingComodatos(
  clientIdDestino: string,
  baseUrlDestino: string
): Promise<{
  success: boolean;
  comodatos?: string[];
  comodatosRaw?: {
    id: string;
    status: string;
    itens: string;
    contrato: string;
  }[];
  error?: string;
}> {
  try {
    const url = `${baseUrlDestino}/admin/estoque/cliente/${clientIdDestino}/comodato/list/`;
    console.log(
      `[SGP] Verificando comodatos existentes para o cliente ${clientIdDestino} em: ${url}`
    );

    const result = await new Promise<BackgroundResponse | undefined>(
      (resolve) => {
        chrome.runtime.sendMessage<BackgroundRequest, BackgroundResponse>(
          { type: "FETCH_TEXT", url },
          (response) => {
            resolve(response);
          }
        );
      }
    );

    if (
      !result ||
      !("success" in result) ||
      !result.success ||
      !("data" in result) ||
      !result.data
    ) {
      return {
        success: false,
        error:
          result && typeof result === "object" && "error" in result
            ? String(result.error)
            : "Sem resposta do background script",
      };
    }

    const dataStr = result.data as string;
    if (
      dataStr &&
      (dataStr.includes('name="username"') ||
        dataStr.includes("/admin/login") ||
        dataStr.includes('id="id_username"'))
    ) {
      return { success: false, error: "Usuário deslogado no .53" };
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(dataStr, "text/html");

    if (
      !doc.body ||
      doc.body.innerText.includes("Page not found") ||
      doc.body.innerText.includes("Erro interno")
    ) {
      return {
        success: false,
        error: "Página não encontrada ou erro no SGP .53",
      };
    }
    let idIdx = 0;
    let statusIdx = 6;
    let itensIdx = 9;
    let contratoIdx = 3;

    const headerCells = Array.from(
      doc.querySelectorAll(
        "th, thead td, thead th, .tablelist thead tr:first-child td, .tablelist thead tr:first-child th"
      )
    );
    if (headerCells.length > 0) {
      const headers = headerCells.map(
        (h) => h.textContent?.trim().toUpperCase() || ""
      );
      const fId = headers.indexOf("ID");
      const fStatus = headers.indexOf("STATUS");
      const fItens = headers.findIndex(
        (h) => h === "ITENS" || h.includes("ITEM") || h === "PRODUTO"
      );
      const fContrato = headers.findIndex(
        (h) => h === "CONTRATO" || h.includes("CONTRATO")
      );
      const fOS = headers.findIndex(
        (h) => h === "OS" || h.includes("ORDEM") || h.includes("SERVIÇO")
      );

      if (fId !== -1) idIdx = fId;
      if (fStatus !== -1) statusIdx = fStatus;
      if (fItens !== -1) itensIdx = fItens;
      if (fContrato !== -1) contratoIdx = fContrato;
      console.log(
        `[SGP] Índices mapeados via headers - ID: ${idIdx}, Status: ${statusIdx}, Itens: ${itensIdx}, Contrato: ${contratoIdx}${fOS !== -1 ? `, OS: ${fOS}` : ""}`
      );
    }

    const comodatoTable = doc.querySelector(
      'table.tablelist, table.list, table[class*="list"], table[class*="comodato"]'
    );
    const tableBody = comodatoTable || doc.body;
    const rows = Array.from(tableBody.querySelectorAll("tr"));
    const existingComodatos: string[] = [];
    const comodatosRaw: {
      id: string;
      status: string;
      itens: string;
      contrato: string;
    }[] = [];
    console.log(
      `[SGP] Analisando ${rows.length} linhas da tabela no .53${comodatoTable ? " (tabela filtrada)" : " (documento inteiro — fallback)"}...`
    );

    for (const row of rows) {
      const cells = Array.from(row.querySelectorAll("td"));
      const maxIdx = Math.max(idIdx, statusIdx, itensIdx, contratoIdx);
      if (cells.length > maxIdx) {
        const id = cells[idIdx]?.textContent?.trim() || "";
        const status = cells[statusIdx]?.textContent?.trim() || "";
        const itens = cells[itensIdx]?.textContent?.trim() || "";
        const contrato = cells[contratoIdx]?.textContent?.trim() || "";

        if (id && !Number.isNaN(Number(id)) && id.length >= 4) {
          console.log(
            `[SGP] Comodato encontrado - ID: ${id}, Status: ${status}, Itens: ${itens}, Contrato: ${contrato}`
          );
          existingComodatos.push(
            `ID: ${id} | Status: ${status} | Itens: ${itens}`
          );
          comodatosRaw.push({ id, status, itens, contrato });
        }
      }
    }

    return { success: true, comodatos: existingComodatos, comodatosRaw };
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    console.error("[SGP] Erro ao verificar comodatos existentes:", err);
    return { success: false, error: errorMessage };
  }
}
