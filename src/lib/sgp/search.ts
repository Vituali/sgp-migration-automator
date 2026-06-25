import { select2SetValue } from "../select2";
import { ORIGEM } from "../constants";
import type {
  BackgroundRequest,
  BackgroundResponse,
} from "../../types/messages";

export function autoSearchLogin(login: string) {
  sessionStorage.setItem("sgp_search_in_progress", "true");
  const input = document.querySelector("#id_clientebusca") as HTMLInputElement;
  const select = document.querySelector(
    "#id_clientebuscatipo"
  ) as HTMLSelectElement;
  if (input && select) {
    input.value = login;
    select.value = "login";
    input.dispatchEvent(new Event("change", { bubbles: true }));
    const btn = input.parentElement?.querySelector("a, button") as HTMLElement;
    if (btn) btn.click();
  }
}

export function autoSearchContract(contractId: string, retry = 0) {
  sessionStorage.setItem("sgp_search_in_progress", "true");
  const input = document.querySelector("#id_clientebusca") as HTMLInputElement;
  const select = document.querySelector(
    "#id_clientebuscatipo"
  ) as HTMLSelectElement;

  if (!input && retry < 8 && window.location.host.includes("35")) {
    if (!window.location.pathname.includes("/admin/servicos/internet/")) {
      console.log(
        `[SGP] Não estamos na página de serviços. Redirecionando para buscar contrato: ${contractId}`
      );
      window.location.href = `/admin/servicos/internet/?ext_search_login=${contractId}`;
      return;
    }
    console.log(
      `[SGP] Buscador não encontrado. Tentando novamente em 400ms... (${retry + 1}/8)`
    );
    setTimeout(() => autoSearchContract(contractId, retry + 1), 400);
    return;
  }

  if (input && select) {
    const options = Array.from(select.options).map((o) => o.value);
    let targetValue = "login";
    if (options.includes("id")) targetValue = "id";
    else if (options.includes("contrato")) targetValue = "contrato";

    select.value = targetValue;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    select2SetValue("#id_clientebuscatipo", targetValue);

    setTimeout(async () => {
      input.value = contractId;
      input.focus();
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      input.dispatchEvent(new Event("keyup", { bubbles: true }));

      let foundAutocomplete = false;
      const maxAttempts = 15;

      for (let i = 0; i < maxAttempts; i++) {
        await new Promise((r) => setTimeout(r, 200));

        const autocompleteItems = document.querySelectorAll(".ui-menu-item");
        if (autocompleteItems.length > 0) {
          console.log(
            `[SGP] Autocomplete detectado na tentativa ${i + 1}. Selecionando...`
          );
          const firstItem =
            autocompleteItems[0].querySelector("div") || autocompleteItems[0];
          (firstItem as HTMLElement).click();
          foundAutocomplete = true;
          break;
        }
      }

      if (!foundAutocomplete) {
        console.log(
          "[SGP] Autocomplete não apareceu após 3s. Tentando botão de busca..."
        );
        const btn = input.parentElement?.querySelector(
          "a, button, .btn-busca-cliente, .search-button"
        ) as HTMLElement;
        if (btn) {
          btn.click();
        } else {
          const globalBtn = document.querySelector(
            '.btn-busca-cliente, .search-button, button[type="submit"], #btn_busca_cliente'
          );
          if (globalBtn) {
            (globalBtn as HTMLElement).click();
          } else {
            input.dispatchEvent(
              new KeyboardEvent("keydown", {
                key: "Enter",
                code: "Enter",
                keyCode: 13,
                which: 13,
                bubbles: true,
              })
            );
          }
        }
      }
    }, 150);
  } else {
    window.location.href = `${ORIGEM}/admin/servicos/internet/list/?id=${contractId}&botao_consulta=Consultar&ext_auto_enter=true`;
  }
}

export async function findClientViaAutocomplete(
  term: string,
  baseUrl: string,
  clientName?: string,
  clientDoc?: string
): Promise<string | null> {
  try {
    console.log(
      `[SGP] Buscando "${term}" via autocomplete em ${baseUrl}... (Doc: ${clientDoc})`
    );
    const url = `${baseUrl}/public/autocomplete/ClienteAutocomplete?term=${encodeURIComponent(term)}`;

    const result = await new Promise<BackgroundResponse | undefined>(
      (resolve) => {
        chrome.runtime.sendMessage<BackgroundRequest, BackgroundResponse>(
          { type: "FETCH_AUTOCOMPLETE", url },
          (response) => {
            resolve(response);
          }
        );
      }
    );

    if (!result || !("success" in result) || !result.success) {
      console.warn(
        `[SGP] Falha no fetch via background: ${
          result && "error" in result ? result.error : "unknown error"
        }`
      );
      return null;
    }

    const data = "data" in result ? result.data : undefined;
    if (Array.isArray(data) && data.length > 0) {
      const isNumericSearch = /^\d+$/.test(term);
      if (isNumericSearch && term.length >= 11) {
        const matchDoc = data.find((item) => {
          const labelNumbers = (item.label || "").replace(/\D/g, "");
          return labelNumbers.includes(term);
        });
        if (matchDoc) {
          console.log(
            `[SGP] Cliente encontrado via Documento no Match: ${matchDoc.label}`
          );
          return String(matchDoc.id || matchDoc.value);
        }
      }

      if (clientDoc && clientDoc.length > 5) {
        const docClean = clientDoc.replace(/[.\-/]/g, "").trim();
        const matchDoc = data.find((item) => {
          const labelClean = (item.label || "").replace(/[.\-/]/g, "");
          return labelClean.includes(docClean);
        });
        if (matchDoc) {
          console.log(
            `[SGP] Cliente encontrado via Documento (clientDoc): ${matchDoc.label}`
          );
          return String(matchDoc.id || matchDoc.value);
        }
      }

      const escapedTerm = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regexLogin = new RegExp(`Login:\\s*${escapedTerm}($|\\s|-)`, "i");
      const regexWord = new RegExp(`\\b${escapedTerm}\\b`, "i");

      let match =
        data.find((item) => regexLogin.test(item.label || "")) ||
        data.find((item) => regexWord.test(item.label || ""));

      if (!match && clientName && clientName.length > 3) {
        const normalizedTarget = clientName
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "");
        match = data.find((item) => {
          const labelNorm = (item.label || "")
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");
          return (
            labelNorm.includes(normalizedTarget) ||
            normalizedTarget.includes(labelNorm.split(" - ")[0].trim())
          );
        });
      }

      if (!match && data.length === 1) {
        const singleLabel = (data[0].label || "").toLowerCase();
        if (
          clientName &&
          singleLabel.includes(clientName.split(" ")[0].toLowerCase())
        ) {
          match = data[0];
        }
      }

      if (!match) {
        console.warn(
          `[SGP] Nenhum match exato para o login "${term}" nos ${data.length} resultados.`
        );
        return null;
      }

      const id = match.id || match.value;
      if (id && !isNaN(Number(id))) {
        console.log(
          `[SGP] Cliente selecionado via Match: ${match.label} (ID: ${id})`
        );
        return String(id);
      }
    }
  } catch (err) {
    console.error("[SGP] Falha ao consultar endpoint de autocomplete:", err);
  }
  return null;
}
