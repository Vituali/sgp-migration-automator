import { toast } from "../../../lib/toast";

export const getDocument = (): Document => {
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
