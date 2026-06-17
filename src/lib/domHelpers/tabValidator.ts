import type { MigrationData } from "../../types/migration";
import { normalizeStr } from "./textUtils";

export const isCorrectTab = (data: MigrationData): boolean => {
  if (!data.loginOriginal && !data.nomeCliente) return true;

  const searchOrig = (data.loginOriginal || "").trim().toLowerCase();
  const searchAlt = (data.loginAlterado || "").trim().toLowerCase();
  const searchName = (data.nomeCliente || "").toLowerCase().trim();
  const path = window.location.pathname;

  const isMatch = (text: string) => {
    if (!text) return false;
    const t = normalizeStr(text);
    const searchOrigNorm = normalizeStr(searchOrig || "");
    const searchAltNorm = normalizeStr(searchAlt || "");
    const searchNameNorm = normalizeStr(searchName || "");
    const searchDocNorm = normalizeStr(data.documentoCliente || "").replace(
      /[.-]/g,
      ""
    );
    const tCleanDoc = t.replace(/[.-]/g, "");

    const escapeReg = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    if (searchOrig) {
      const escapedOrig = escapeReg(searchOrigNorm);
      const explicitRegex = new RegExp(
        `login:\\s*${escapedOrig}(?:[^a-zA-Z0-9._-]|$)[^a-zA-Z0-9._-]*`,
        "i"
      );
      const pattern = new RegExp(
        `(?:[^a-zA-Z0-9._-]|^)${escapedOrig}(?:[^a-zA-Z0-9._-]|$)`,
        "i"
      );
      if (t === searchOrigNorm || explicitRegex.test(t) || pattern.test(t))
        return true;
    }
    if (searchAlt) {
      const escapedAlt = escapeReg(searchAltNorm);
      const explicitRegex = new RegExp(
        `login:\\s*${escapedAlt}(?:[^a-zA-Z0-9._-]|$)[^a-zA-Z0-9._-]*`,
        "i"
      );
      const pattern = new RegExp(
        `(?:[^a-zA-Z0-9._-]|^)${escapedAlt}(?:[^a-zA-Z0-9._-]|$)`,
        "i"
      );
      if (t === searchAltNorm || explicitRegex.test(t) || pattern.test(t))
        return true;
    }

    if (searchNameNorm && searchNameNorm.length > 5) {
      if (t === searchNameNorm || t.includes(searchNameNorm)) return true;
      if (
        searchNameNorm.length > 10 &&
        t.length > 10 &&
        (t.includes(searchNameNorm) || searchNameNorm.includes(t))
      )
        return true;
    }

    if (searchDocNorm && searchDocNorm.length > 5) {
      if (tCleanDoc.includes(searchDocNorm)) return true;
    }

    return false;
  };

  const idInUrl =
    path.match(/\/(?:internet|contrato|servicos|onu|cliente)\/(\d+)\//)?.[1] ||
    path.match(/\/cliente\/(\d+)/)?.[1] ||
    path.match(/\/contrato\/(\d+)/)?.[1];

  if (idInUrl) {
    const calculatedContractId1 = data.contratoIdOrigem
      ? String(Number(data.contratoIdOrigem) + 121896)
      : "";
    const calculatedClientId = data.clienteIdOrigem
      ? String(Number(data.clienteIdOrigem) + 119899)
      : "";

    const isKnownId =
      data.servicoIdOrigem === idInUrl ||
      data.servicoIdDestino === idInUrl ||
      data.contratoIdOrigem === idInUrl ||
      data.contratoIdDestino === idInUrl ||
      calculatedContractId1 === idInUrl ||
      calculatedClientId === idInUrl ||
      data.onuIdOrigem === idInUrl;

    if (isKnownId) return true;

    const urlParams = new URLSearchParams(window.location.search);
    const sid = urlParams.get("servico_id");
    if (sid && (data.servicoIdDestino === sid || data.servicoIdOrigem === sid))
      return true;

    if (
      window.location.host.includes("53") &&
      (data.servicoIdDestino || data.contratoIdDestino) &&
      idInUrl
    ) {
      if (path.match(/\/(internet|contrato|servicos|cadastro)\//)) {
        const pageContent = document.body.innerText.toLowerCase();
        const searchOrigStr = (data.loginOriginal || "").toLowerCase();
        const searchNameStr = (data.nomeCliente || "").toLowerCase();

        const isIdentityMatch =
          (searchOrigStr && pageContent.includes(searchOrigStr)) ||
          (searchNameStr &&
            searchNameStr.length > 5 &&
            pageContent.includes(searchNameStr));

        if (isIdentityMatch) {
          console.log(
            `[SGP Safety] ID ${idInUrl} validado por identidade no destino.`
          );
          return true;
        }

        console.warn(
          `[SGP Safety] Aba bloqueada: ID ${idInUrl} não coincide com destino ${data.servicoIdDestino}/${data.contratoIdDestino}`
        );
        return false;
      }
    }
  }

  const inputs = document.querySelectorAll(
    'input[name*="login"], #id_onu_login, #id_login, #id_description, #id_service-autocomplete, #id_clientebusca'
  );
  for (const input of Array.from(inputs)) {
    const val = (input as HTMLInputElement).value || "";
    if (val.length < 3) continue;
    if (isMatch(val)) return true;
  }

  const loginElements = document.querySelectorAll(
    "span.blue_bold, .ss_bold2, #id_cliente_descr, .nome_cliente, .breadcrumb, .box-title, strong, b, .ss_bold, td.bold, .page-header h1, .profile-username"
  );
  let foundIdentification = false;

  for (const el of Array.from(loginElements)) {
    const text = el.textContent?.trim().toLowerCase() || "";
    if (text === "" || text.length < 3) continue;
    foundIdentification = true;
    if (isMatch(text)) return true;
  }

  const bodyTextNorm = normalizeStr(document.body.innerText);
  const searchDoc = (data.documentoCliente || "").replace(/[.-]/g, "");
  const bodyClean = document.body.innerText.toLowerCase().replace(/[.-]/g, "");

  if (searchOrig && bodyTextNorm.includes(normalizeStr(searchOrig)))
    return true;
  if (searchAlt && bodyTextNorm.includes(normalizeStr(searchAlt))) return true;
  if (
    searchName &&
    searchName.length > 5 &&
    bodyTextNorm.includes(normalizeStr(searchName))
  )
    return true;
  if (searchDoc && searchDoc.length > 5 && bodyClean.includes(searchDoc))
    return true;

  if (window.location.host.includes("53") && !data.servicoIdDestino) {
    const searchDocParam = (data.documentoCliente || "").replace(/[.-]/g, "");
    const bodyCleanParam = document.body.innerText
      .toLowerCase()
      .replace(/[.-]/g, "");

    if (searchOrig && bodyTextNorm.includes(normalizeStr(searchOrig)))
      return true;
    if (searchName && bodyTextNorm.includes(normalizeStr(searchName)))
      return true;
    if (
      searchDocParam &&
      searchDocParam.length > 5 &&
      bodyCleanParam.includes(searchDocParam)
    )
      return true;
  }

  if (foundIdentification && !path.includes("/list/")) {
    console.warn(
      "[SGP Safety] Bloqueio de segurança: Elementos de ID encontrados mas nenhum bate com",
      searchOrig,
      "ou",
      searchName
    );
    return false;
  }

  return true;
};
