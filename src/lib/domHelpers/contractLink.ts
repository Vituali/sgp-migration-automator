import type { MigrationData } from "../../types/migration";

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

      const normalizedCell = cellText
        .replace(/\s+/g, " ")
        .replace(/login\s*:\s*/g, "login:");
      const escapedLog = log.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      const explicitRegex = new RegExp(
        `login:${escapedLog}(?:[^a-zA-Z0-9._-]|$)[^a-zA-Z0-9._-]*`,
        "i"
      );
      if (explicitRegex.test(normalizedCell)) {
        return true;
      }

      if (cellText === log) {
        return true;
      }

      const loginRegex = new RegExp(
        `(?:[^a-zA-Z0-9._-]|^)${escapedLog}(?:[^a-zA-Z0-9._-]|$)`,
        "i"
      );
      const hasWord = loginRegex.test(cellText);
      if (hasWord) {
        const words = cellText.split(/\s+/).filter((w) => w.length > 0);

        if (words.length === 1) return true;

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

  let target = filteredLinks.find((link) => {
    const text = link.textContent?.trim().toLowerCase() || "";
    return text === searchOrig || (searchAlt && text === searchAlt);
  });

  if (target) {
    console.log("[SGP] Match exato de login encontrado no texto do link.");
    return target;
  }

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
