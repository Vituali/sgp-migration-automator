import type { MigrationData } from "../types/migration";

export const isOfflineElement = (root: Element | Document | null): boolean => {
  if (!root) return false;
  return Array.from(root.querySelectorAll('.badge.red, .badge, .label-danger, .label-important, .ss_bold_red')).some(el => {
    const t = el.textContent?.trim().toLowerCase() || "";
    return t.includes("offline") || t.includes("desconectado") || t.includes("down");
  });
};

export const normalizeStr = (s: string) =>
  s.toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, ' ')
    .trim();

export const getTextDeep = (root: Node): string => {
  let text = "";
  if (root.nodeType === Node.TEXT_NODE) return root.textContent || "";
  if (root.nodeType === Node.ELEMENT_NODE) {
    const el = root as HTMLElement;
    if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return "";
    text += " " + (el.innerText || "") + " " + ((el as any).value || "");
    if (el.shadowRoot) text += " " + getTextDeep(el.shadowRoot);
  }
  for (const child of Array.from(root.childNodes)) {
    text += " " + getTextDeep(child);
  }
  return text;
};

export const findContractLink = (links: HTMLElement[], data: MigrationData): HTMLElement | undefined => {
  if (links.length === 0) return undefined;

  const searchOrig = (data.loginOriginal || "").trim().toLowerCase();
  const searchAlt = (data.loginAlterado || "").trim().toLowerCase();

  if (!searchOrig) return links[0];

  const isMatch = (text: string) => {
    if (!text) return false;
    const t = text.trim().toLowerCase();

    if (t === searchOrig || (searchAlt && t === searchAlt)) return true;

    const strictPatternOrig = new RegExp(`login:\\s*${searchOrig}(\\s|$)`, 'i');
    if (strictPatternOrig.test(t)) return true;

    if (searchAlt) {
      const strictPatternAlt = new RegExp(`login:\\s*${searchAlt}(\\s|$)`, 'i');
      if (strictPatternAlt.test(t)) return true;
    }

    const boundaryPatternOrig = new RegExp(`\\b${searchOrig}\\b`, 'i');
    if (boundaryPatternOrig.test(t)) return true;

    if (searchAlt) {
      const boundaryPatternAlt = new RegExp(`\\b${searchAlt}\\b`, 'i');
      if (boundaryPatternAlt.test(t)) return true;
    }

    return false;
  };

  const isPartialMatch = (text: string) => {
    if (!text) return false;
    const t = text.trim().toLowerCase();

    const patternOrig = new RegExp(`\\b${searchOrig}\\b`, 'i');
    if (patternOrig.test(t)) return true;

    if (searchAlt) {
      const patternAlt = new RegExp(`\\b${searchAlt}\\b`, 'i');
      if (patternAlt.test(t)) return true;
    }

    return false;
  };

  console.log(`[SGP] Buscando contrato para "${searchOrig}" entre ${links.length} links...`);

  let target = links.find(link => isMatch(link.textContent || ""));

  if (!target && data.servicoIdDestino && window.location.host.includes("53")) {
    target = links.find(link => link.getAttribute("href")?.includes(`/${data.servicoIdDestino}/`));
  }

  if (!target && data.servicoIdOrigem && window.location.host.includes("35")) {
    target = links.find(link => link.getAttribute("href")?.includes(`/${data.servicoIdOrigem}/`));
  }

  if (!target) {
    target = links.find(link => {
      const tr = link.closest("tr") || link.closest(".item-contrato") || link.closest(".box") || link.parentElement?.closest("div");
      if (!tr) return false;

      const content = tr.textContent?.toLowerCase() || "";
      if (isMatch(content) || isPartialMatch(content)) return true;
      return false;
    });
  }

  if (!target && searchOrig.length > 5) {
    target = links.find(link => isPartialMatch(link.textContent || ""));
  }

  if (!target && links.length === 1) {
    if (document.body.innerText.toLowerCase().includes(searchOrig)) {
      console.log("[SGP] Apenas um link e login encontrado na página. Assumindo que é este.");
      return links[0];
    }
  }

  if (target) console.log("[SGP] Link do contrato encontrado:", target.getAttribute("href"));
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
    const searchDocNorm = normalizeStr(data.documentoCliente || "").replace(/[.\-]/g, "");
    const tCleanDoc = t.replace(/[.\-]/g, "");

    if (searchOrig) {
      const pattern = new RegExp(`\\b${searchOrigNorm}\\b`, 'i');
      if (t === searchOrigNorm || t.includes(`login: ${searchOrigNorm}`) || pattern.test(t)) return true;
    }
    if (searchAlt) {
      const pattern = new RegExp(`\\b${searchAltNorm}\\b`, 'i');
      if (t === searchAltNorm || t.includes(`login: ${searchAltNorm}`) || pattern.test(t)) return true;
    }

    if (searchNameNorm && searchNameNorm.length > 5) {
      if (t === searchNameNorm || t.includes(searchNameNorm)) return true;
      if (searchNameNorm.length > 10 && t.length > 10 && (t.includes(searchNameNorm) || searchNameNorm.includes(t))) return true;
    }

    if (searchDocNorm && searchDocNorm.length > 5) {
      if (tCleanDoc.includes(searchDocNorm)) return true;
    }

    return false;
  };

  const idInUrl = path.match(/\/(?:internet|contrato|servicos|onu|cliente)\/(\d+)\//)?.[1] ||
    path.match(/\/cliente\/(\d+)/)?.[1] ||
    path.match(/\/contrato\/(\d+)/)?.[1];

  if (idInUrl) {
    const isKnownId = data.servicoIdOrigem === idInUrl ||
      data.servicoIdDestino === idInUrl ||
      data.contratoIdOrigem === idInUrl ||
      data.contratoIdDestino === idInUrl ||
      (data as any).onuIdOrigem === idInUrl;

    if (isKnownId) return true;

    const urlParams = new URLSearchParams(window.location.search);
    const sid = urlParams.get('servico_id');
    if (sid && (data.servicoIdDestino === sid || data.servicoIdOrigem === sid)) return true;

    if (window.location.host.includes("53") && (data.servicoIdDestino || data.contratoIdDestino) && idInUrl) {
      if (path.match(/\/(internet|contrato|servicos|cadastro)\//)) {
        const pageContent = document.body.innerText.toLowerCase();
        const searchOrigStr = (data.loginOriginal || "").toLowerCase();
        const searchNameStr = (data.nomeCliente || "").toLowerCase();

        const isIdentityMatch = (searchOrigStr && pageContent.includes(searchOrigStr)) ||
          (searchNameStr && searchNameStr.length > 5 && pageContent.includes(searchNameStr));

        if (isIdentityMatch) {
          console.log(`[SGP Safety] ID ${idInUrl} validado por identidade no destino.`);
          return true;
        }

        console.warn(`[SGP Safety] Aba bloqueada: ID ${idInUrl} não coincide com destino ${data.servicoIdDestino}/${data.contratoIdDestino}`);
        return false;
      }
    }
  }

  const inputs = document.querySelectorAll('input[name*="login"], #id_onu_login, #id_login, #id_description, #id_service-autocomplete, #id_clientebusca');
  for (const input of Array.from(inputs)) {
    const val = (input as HTMLInputElement).value || "";
    if (val.length < 3) continue;
    if (isMatch(val)) return true;
  }

  const loginElements = document.querySelectorAll('span.blue_bold, .ss_bold2, #id_cliente_descr, .nome_cliente, .breadcrumb, .box-title, strong, b, .ss_bold, td.bold, .page-header h1, .profile-username');
  let foundIdentification = false;

  for (const el of Array.from(loginElements)) {
    const text = el.textContent?.trim().toLowerCase() || "";
    if (text === "" || text.length < 3) continue;
    foundIdentification = true;
    if (isMatch(text)) return true;
  }

  const bodyTextNorm = normalizeStr(document.body.innerText);
  const searchDoc = (data.documentoCliente || "").replace(/[.\-]/g, "");
  const bodyClean = document.body.innerText.toLowerCase().replace(/[.\-]/g, "");

  if (searchOrig && bodyTextNorm.includes(normalizeStr(searchOrig))) return true;
  if (searchAlt && bodyTextNorm.includes(normalizeStr(searchAlt))) return true;
  if (searchName && searchName.length > 5 && bodyTextNorm.includes(normalizeStr(searchName))) return true;
  if (searchDoc && searchDoc.length > 5 && bodyClean.includes(searchDoc)) return true;

  if (window.location.host.includes("53") && !data.servicoIdDestino) {
    const searchDocParam = (data.documentoCliente || "").replace(/[.\-]/g, "");
    const bodyCleanParam = document.body.innerText.toLowerCase().replace(/[.\-]/g, "");

    if (searchOrig && bodyTextNorm.includes(normalizeStr(searchOrig))) return true;
    if (searchName && bodyTextNorm.includes(normalizeStr(searchName))) return true;
    if (searchDocParam && searchDocParam.length > 5 && bodyCleanParam.includes(searchDocParam)) return true;
  }

  if (foundIdentification && !path.includes("/list/")) {
    console.warn("[SGP Safety] Bloqueio de segurança: Elementos de ID encontrados mas nenhum bate com", searchOrig, "ou", searchName);
    return false;
  }

  return true;
};

export const scrapeVencimento = (doc: Document): string => {
  const cells = Array.from(doc.querySelectorAll('td, th, span, div, label'));
  for (const cell of cells) {
    const text = cell.textContent || "";
    if (/vencimento/i.test(text) && !/status|motivo|data/i.test(text)) {
      if (cell.tagName === 'TD' || cell.tagName === 'TH') {
        const next = cell.nextElementSibling;
        if (next) {
          const val = next.textContent?.trim() || "";
          if (/^\d+$/.test(val)) return val;
        }
      }
      const tr = cell.closest('tr');
      if (tr) {
        const trText = tr.textContent || "";
        const match = trText.match(/vencimento\s*:\s*(\d+)/i) || 
                      trText.match(/vencimento\s+(\d+)/i) ||
                      trText.match(/dia\s*vencimento\s*:\s*(\d+)/i) ||
                      trText.match(/dia\s+(\d+)/i);
        if (match && match[1]) return match[1];
      }
    }
  }
  
  const pageText = doc.body?.textContent || "";
  const matchGeneral = pageText.match(/Vencimento\s*:\s*(\d+)/i) || 
                        pageText.match(/Vencimento\s+(\d+)/i) || 
                        pageText.match(/Dia\s*vencimento\s*:\s*(\d+)/i);
  if (matchGeneral && matchGeneral[1]) {
    return matchGeneral[1];
  }
  
  return "10";
};
