import { toast } from "../../../lib/toast";

const getDocument = (): Document => {
  const iframe = Array.from(document.querySelectorAll("iframe")).find((f) => {
    try {
      if (!f.contentDocument) return false;
      const src = f.getAttribute("src") || "";
      const id = f.id || "";
      const name = f.name || "";
      return (
        src.startsWith("/") ||
        src.includes(window.location.host) ||
        id.includes("content") ||
        name.includes("content") ||
        id.includes("django") ||
        name.includes("django")
      );
    } catch {
      return false;
    }
  }) as HTMLIFrameElement;

  if (iframe && iframe.contentDocument) {
    return iframe.contentDocument;
  }
  return document;
};

export const findInternetServiceId = (contractId: string): string => {
  const doc = getDocument();
  const rows = Array.from(doc.querySelectorAll("tr, .item-contrato, .box"));
  for (const row of rows) {
    const text = row.textContent || "";
    const hasContractId = new RegExp(`\\b${contractId}\\b`).test(text);
    if (hasContractId) {
      const link = row.querySelector(
        'a[href*="/admin/servicos/internet/"]'
      ) as HTMLAnchorElement;
      if (link) {
        const match = link.href.match(/\/servicos\/internet\/(\d+)\//);
        if (match && match[1]) {
          return match[1];
        }
      }
    }
  }

  const allLinks = Array.from(
    doc.querySelectorAll('a[href*="/admin/servicos/internet/"]')
  ) as HTMLAnchorElement[];
  for (const link of allLinks) {
    const match = link.href.match(/\/servicos\/internet\/(\d+)\//);
    if (match && match[1]) {
      if (allLinks.length === 1) {
        return match[1];
      }
    }
  }

  return "";
};

export const setSelect2Service = (serviceName: string): boolean => {
  const doc = getDocument();
  const select = doc.getElementById("id_servicog-plano") as HTMLSelectElement;
  if (!select) {
    console.warn(
      "[Servicos] Select 'id_servicog-plano' não encontrado no DOM."
    );
    return false;
  }

  const options = Array.from(select.options);
  const targetOption = options.find((o) =>
    o.text.toUpperCase().includes(serviceName.toUpperCase())
  );

  if (targetOption) {
    select.value = targetOption.value;
    select.dispatchEvent(new Event("change", { bubbles: true }));

    // Atualiza o container visual do Select2 se ele existir na página
    const container = doc.getElementById("select2-id_servicog-plano-container");
    if (container) {
      container.textContent = targetOption.text;
      container.title = targetOption.text;
    }
    toast.success(`Serviço selecionado: ${targetOption.text}`);
    return true;
  }

  console.warn(
    `[Servicos] Opção contendo "${serviceName}" não encontrada no select.`
  );
  return false;
};

export const submitServiceForm = (): boolean => {
  const doc = getDocument();
  const btnSubmit = doc.querySelector(
    'input[type="submit"].button.green, .submit-row input[type="submit"]'
  ) as HTMLInputElement;
  if (btnSubmit) {
    toast.info("Enviando formulário de cadastro...");
    btnSubmit.dispatchEvent(
      new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
        view: window,
      })
    );
    return true;
  }

  toast.error("Botão de cadastro não encontrado.");
  return false;
};

export const findAllContractIds = (): string[] => {
  const doc = getDocument();
  const ids: string[] = [];

  const cells = Array.from(
    doc.querySelectorAll(
      "table.tablelistclientecontratocentralacesso tbody tr td:first-child, table.tablelistclientecontratocentralacesso tbody tr td.sorting_1"
    )
  );
  cells.forEach((cell) => {
    const text = cell.textContent?.trim() || "";
    if (text && /^\d+$/.test(text)) {
      ids.push(text);
    }
  });

  if (ids.length > 0) {
    return Array.from(new Set(ids));
  }

  const links = Array.from(
    doc.querySelectorAll('a[href*="/contrato/"]')
  ) as HTMLAnchorElement[];
  links.forEach((link) => {
    const match = link.href.match(/\/contrato\/(\d+)\//);
    if (match && match[1]) {
      ids.push(match[1]);
    }
  });

  return Array.from(new Set(ids));
};
