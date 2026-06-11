import type { MigrationData } from "../types/migration";

export type ServiceIssue = "offline" | "migrated" | null;

export const getServiceIssue = (
  root: Element | Document | null
): ServiceIssue => {
  if (!root) return null;

  const text =
    (root as HTMLElement).innerText?.toLowerCase() ||
    root.textContent?.toLowerCase() ||
    "";

  // Check for indicators of already migrated
  if (text.includes("migracao sgp") || text.includes("migração sgp")) {
    return "migrated";
  }

  // Check for login ending in '1' which is our migration pattern
  const loginEl = root.querySelector("#id_servicoi-login, span.blue_bold");
  if (loginEl) {
    const loginText = loginEl.textContent?.trim().toLowerCase() || "";
    if (loginText.endsWith("1")) return "migrated";
  }

  // Check for badges
  const badges = Array.from(
    root.querySelectorAll(
      ".badge.red, .badge, .label-danger, .label-important, .ss_bold_red, .label-warning"
    )
  );
  for (const el of badges) {
    const t = el.textContent?.trim().toLowerCase() || "";
    if (
      t.includes("offline") ||
      t.includes("desconectado") ||
      t.includes("down")
    )
      return "offline";
    if (
      t.includes("cancelado") &&
      (text.includes("migracao sgp") || text.includes("migração sgp"))
    )
      return "migrated";
  }

  return null;
};

export const isOfflineElement = (root: Element | Document | null): boolean => {
  return getServiceIssue(root) !== null;
};

export const normalizeStr = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();

export const getTextDeep = (root: Node): string => {
  let text = "";
  if (root.nodeType === Node.TEXT_NODE) return root.textContent || "";
  if (root.nodeType === Node.ELEMENT_NODE) {
    const el = root as HTMLElement;
    if (el.tagName === "SCRIPT" || el.tagName === "STYLE") return "";
    text +=
      " " + (el.innerText || "") + " " + ((el as HTMLInputElement).value || "");
    if (el.shadowRoot) text += " " + getTextDeep(el.shadowRoot);
  }
  for (const child of Array.from(root.childNodes)) {
    text += " " + getTextDeep(child);
  }
  return text;
};

const doesRowMatchLogin = (
  tr: HTMLElement,
  login: string,
  name: string,
  altLogin?: string
): boolean => {
  const loginClean = login.trim().toLowerCase();
  const altClean = altLogin ? altLogin.trim().toLowerCase() : "";
  const nameClean = name.trim().toLowerCase();

  const cells = Array.from(tr.querySelectorAll("td"));
  if (cells.length === 0) {
    const text = tr.textContent?.toLowerCase() || "";
    return (
      new RegExp(`\\b${loginClean}\\b`, "i").test(text) ||
      (altClean ? new RegExp(`\\b${altClean}\\b`, "i").test(text) : false)
    );
  }

  return cells.some((cell) => {
    const cellText = cell.textContent?.trim().toLowerCase() || "";
    if (!cellText) return false;

    const checkLogin = (log: string) => {
      if (!log) return false;

      // Normaliza espaços para evitar problemas com formatação/tags do SGP
      const normalizedCell = cellText
        .replace(/\s+/g, " ")
        .replace(/login\s*:\s*/g, "login:");
      const escapedLog = log.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      // 1. Se o login está explicitamente etiquetado na célula ("login:kelvinmotta")
      const explicitRegex = new RegExp(
        `login:${escapedLog}(?:[^a-zA-Z0-9._-]|$)[^a-zA-Z0-9._-]*`,
        "i"
      );
      if (explicitRegex.test(normalizedCell)) {
        return true;
      }

      // 2. Se a célula contém exatamente o login (coluna de login pura)
      if (cellText === log) {
        return true;
      }

      // 3. Busca por palavra com limite customizado (evitando que '.', '-', '_' quebrem o login de forma a gerar falso positivo)
      const loginRegex = new RegExp(
        `(?:[^a-zA-Z0-9._-]|^)${escapedLog}(?:[^a-zA-Z0-9._-]|$)`,
        "i"
      );
      const hasWord = loginRegex.test(cellText);
      if (hasWord) {
        const words = cellText.split(/\s+/).filter((w) => w.length > 0);

        // Se a célula só tem uma palavra (ex: o próprio login na coluna de login), é match de login!
        if (words.length === 1) return true;

        // Se a célula tem múltiplas palavras (espaços), ela representa um Nome/Razão Social.
        // Só aceitamos se ela bater com o nome do cliente que estamos migrando!
        if (nameClean) {
          const nameWords = nameClean.split(/\s+/).filter((w) => w.length > 2);
          const hasUnknownWord = words.some((w) => {
            if (w.length <= 2 || w === log) return false;
            const normW = w.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            return !nameWords.some((nw) => {
              const normNw = nw
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "");
              return normNw.includes(normW) || normW.includes(normNw);
            });
          });
          if (!hasUnknownWord) return true;
        }
      }
      return false;
    };

    return checkLogin(loginClean) || (altClean && checkLogin(altClean));
  });
};

export const findContractLink = (
  links: HTMLElement[],
  data: MigrationData
): HTMLElement | undefined => {
  const filteredLinks = links.filter((link) => {
    const href = link.getAttribute("href") || "";

    // 1. Excluir links que não são detalhes de um contrato/serviço específico
    const excludedKeywords = [
      "/list/",
      "/update/",
      "/lote/",
      "/add/",
      "/delete/",
      "/suspender/",
      "/imprimir/",
      "/historico/",
      "/desvincular/",
    ];
    if (excludedKeywords.some((keyword) => href.includes(keyword))) {
      return false;
    }

    // 2. O link deve conter um ID numérico (ex: /internet/17113/)
    const hasNumericId = /\/\d+(\/|\?|$)/.test(href);
    return hasNumericId;
  });

  if (filteredLinks.length === 0) return undefined;

  const searchOrig = (data.loginOriginal || "").trim().toLowerCase();
  const searchAlt = (data.loginAlterado || "").trim().toLowerCase();
  const searchName = (data.nomeCliente || "").trim().toLowerCase();

  if (!searchOrig) return filteredLinks[0];

  console.log(
    `[SGP] Buscando contrato para "${searchOrig}" (Nome: "${searchName}") entre ${filteredLinks.length} links...`
  );

  // 1. TENTA MATCH EXATO DO LOGIN NO TEXTO DO LINK (NÍVEL DE CERTEZA MÁXIMO)
  let target = filteredLinks.find((link) => {
    const text = link.textContent?.trim().toLowerCase() || "";
    return text === searchOrig || (searchAlt && text === searchAlt);
  });

  if (target) {
    console.log("[SGP] Match exato de login encontrado no texto do link.");
    return target;
  }

  // 2. TENTA MATCH EXATO NO ATRIBUTO HREF (SGP às vezes coloca o login na URL)
  target = filteredLinks.find((link) => {
    const href = link.getAttribute("href")?.toLowerCase() || "";
    return (
      href.includes(`/${searchOrig}/`) ||
      (searchAlt && href.includes(`/${searchAlt}/`))
    );
  });

  if (target) {
    console.log("[SGP] Match de login encontrado no HREF.");
    return target;
  }

  // 3. BUSCA POR LINHA (TR) - VALIDAÇÃO DUPLA INTELIGENTE (LOGIN + EVITA HOMÔNIMOS)
  target = filteredLinks.find((link) => {
    const tr =
      link.closest("tr") ||
      link.closest(".item-contrato") ||
      link.closest(".box") ||
      link.parentElement?.closest("div");
    if (!tr) return false;

    return doesRowMatchLogin(
      tr as HTMLElement,
      searchOrig,
      searchName,
      searchAlt
    );
  });

  if (target) {
    console.log("[SGP] Match inteligente de linha encontrado.");
    return target;
  }

  // 4. FALLBACK POR ID (Se já conhecemos o ID ou calculamos por offset +121896)
  if (!target && data.contratoIdOrigem && window.location.host.includes("53")) {
    const calculatedContractId = Number(data.contratoIdOrigem) + 121896;
    console.log(
      `[SGP] Buscando link por ID de contrato calculado: ${calculatedContractId}`
    );
    target = filteredLinks.find((link) => {
      const href = link.getAttribute("href") || "";
      return (
        href.includes(`/contrato/${calculatedContractId}/`) ||
        href.includes(`/internet/${calculatedContractId}/`) ||
        href.includes(`/${calculatedContractId}/`)
      );
    });
  }

  if (!target && data.servicoIdDestino && window.location.host.includes("53")) {
    target = filteredLinks.find((link) =>
      link.getAttribute("href")?.includes(`/${data.servicoIdDestino}/`)
    );
  }

  if (!target && data.servicoIdOrigem && window.location.host.includes("35")) {
    target = filteredLinks.find((link) =>
      link.getAttribute("href")?.includes(`/${data.servicoIdOrigem}/`)
    );
  }

  if (target)
    console.log(
      "[SGP] Link do contrato encontrado:",
      target.getAttribute("href")
    );
  return target;
};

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
