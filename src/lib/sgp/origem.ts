import type { MigrationData } from "../../types/migration";
import { SELECTORS } from "../selectors";
import { clickOrSimulate } from "./clickUtils";
import { waitForElement } from "./waitFor";
import { select2SetValue, select2SetByText } from "../select2";
import { storage } from "../storage";
import { toast } from "../toast";

const cleanName = (raw: string): string => {
  if (!raw) return "";
  let name = raw;
  name = name.replace(/Cliente\s*(ID)?[:]?\s*\d+\s*[:]?\s*/i, "");
  name = name.replace(/\r?\n|\r/g, " ").replace(/\s+/g, " ");
  name = name.replace(
    /Nome\/Razão\s*Social|Serviço\s*[:|-]?|Servico\s*[:|-]?/i,
    ""
  );
  name = name.split(
    /CPF\/CNPJ|Documento:|Contratos|Endereço|Contatos|Ativos:|Inviabilizados|Cancelados|Opções|IDContrato|IDCliente/i
  )[0];
  name = name.replace(/^[\s:-]+/, "");

  const systemWords = [
    "inviabilizados",
    "ativos",
    "serviço",
    "servico",
    "contratos",
    "opções",
    "internet",
    "venda",
    "vendas",
    "tipo",
    "idcontrato",
    "idcliente",
    "nome",
    "razãosocial",
    "telefone",
    "email",
    "observação",
    "login",
  ];
  if (
    systemWords.some((word) => name.toLowerCase().trim() === word) ||
    name.length < 2
  ) {
    return "";
  }
  return name.trim();
};

export async function collectServiceData(): Promise<Partial<MigrationData>> {
  const data: Partial<MigrationData> = {
    loginOriginal:
      (
        document.querySelector(SELECTORS.origem.login) as HTMLElement
      )?.innerText.trim() || "",
    servicoIdOrigem:
      window.location.pathname.match(/\/internet\/(\d+)\//)?.[1] || "",
    contratoIdOrigem:
      (
        document.querySelector(
          'a[href*="/admin/contrato/"]'
        ) as HTMLAnchorElement
      )?.href.match(/\/contrato\/(\d+)\//)?.[1] || "",
    nomeCliente: "",
  };

  let clienteIdOrigem = "";
  const urlClientMatch = window.location.pathname.match(/\/cliente\/(\d+)/);
  if (urlClientMatch) {
    clienteIdOrigem = urlClientMatch[1];
  } else {
    const clientLinks = Array.from(
      document.querySelectorAll('a[href*="/cliente/"]')
    ) as HTMLAnchorElement[];
    for (const link of clientLinks) {
      const match = link.href.match(/\/cliente\/(\d+)/);
      if (match) {
        clienteIdOrigem = match[1];
        break;
      }
    }
  }
  if (clienteIdOrigem) {
    data.clienteIdOrigem = clienteIdOrigem;
  }

  const allLabels = Array.from(
    document.querySelectorAll("td, span, b, label, div")
  );
  const nameLabel = allLabels.find((el) => {
    const text = el.textContent || "";
    return (
      text.includes("Nome/Razão Social") &&
      !text.includes("IDContrato") &&
      !text.includes("IDCliente")
    );
  });
  if (nameLabel) {
    const parent = nameLabel.closest("tr") || nameLabel.parentElement;
    if (parent) {
      const fullText = parent.textContent || "";
      const match = fullText.match(/Nome\/Razão\s*Social\s*:\s*([^|]+)/i);
      if (match && match[1]) {
        data.nomeCliente = cleanName(match[1]);
      }
    }
  }

  if (window.location.pathname.includes("/vendas/")) {
    const salesRow = Array.from(document.querySelectorAll("tr")).find(
      (r) =>
        r.textContent?.includes("Opções") && r.textContent?.includes("Ativo")
    );
    if (salesRow) {
      const loginLink = salesRow.querySelector(
        'a[href*="/servicos/internet/"]'
      ) as HTMLAnchorElement;
      if (loginLink) {
        data.loginOriginal = loginLink.textContent?.trim() || "";
      }

      const cells = Array.from(salesRow.querySelectorAll("td"));
      if (cells.length > 5) {
        if (!data.loginOriginal) {
          const possibleLogin = cells[4]?.textContent?.trim();
          if (possibleLogin && possibleLogin.length > 3)
            data.loginOriginal = possibleLogin;
        }
        if (!data.contratoIdOrigem)
          data.contratoIdOrigem = cells[3].textContent?.trim() || "";
      }
    }
  }
  if (!data.nomeCliente) {
    const selectors_list = [
      ".box-title",
      "h1.page-header",
      ".nome_cliente b",
      "#id_cliente_descr",
      ".breadcrumb-item.active",
    ];

    for (const sel of selectors_list) {
      const el = document.querySelector(sel) as HTMLElement;
      if (el) {
        const cleaned = cleanName(el.innerText);
        if (cleaned && cleaned.length > 3) {
          data.nomeCliente = cleaned;
          break;
        }
      }
    }
  }

  const documentoLabel = allLabels.find((el) => {
    const text = el.textContent || "";
    return (
      (text.includes("CPF/CNPJ") || text.includes("Documento:")) &&
      !text.includes("IDContrato")
    );
  });
  if (documentoLabel) {
    const parent = documentoLabel.closest("tr") || documentoLabel.parentElement;
    const rowText = (parent?.textContent || "").trim();

    const formattedMatch = rowText.match(
      /(\d{3}\.\d{3}\.\d{3}-\d{2})|(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/
    );
    if (formattedMatch) {
      data.documentoCliente = formattedMatch[0].replace(/[^\d]/g, "");
    } else {
      const cleanMatch = rowText.match(/\b\d{11}\b|\b\d{14}\b/);
      if (cleanMatch) {
        data.documentoCliente = cleanMatch[0];
      } else {
        const cleanedText = rowText
          .replace(/CPF\/CNPJ|Documento:/i, "")
          .replace(/[^\w\s]/g, "")
          .trim();
        const words = cleanedText.split(/\s+/).filter((w) => w.length > 5);
        const firstNumeric = words.find((w) => /^\d+$/.test(w));
        if (firstNumeric) {
          data.documentoCliente = firstNumeric;
        }
      }
    }
  }

  const allCells = Array.from(document.querySelectorAll("td, span, b"));
  const addrCell = allCells.find((el) => el.textContent?.includes("Addr:"));
  if (addrCell) {
    const parent = addrCell.closest("tr") || addrCell.parentElement;
    const val = parent
      ?.querySelector("td:last-child, span.blue_bold, b:last-child")
      ?.textContent?.trim();
    if (val && val.length > 5) data.serial = val;
  }

  const serialInput = document.querySelector(
    SELECTORS.origem.serial
  ) as HTMLInputElement;
  if (serialInput?.value) data.serial = serialInput.value;

  const fields = {
    wifiSsid: SELECTORS.origem.wifiSsid,
    wifiPassword: SELECTORS.origem.wifiPassword,
    wifiSsid5: SELECTORS.origem.wifiSsid5,
    wifiPassword5: SELECTORS.origem.wifiPassword5,
    wifiChannel: SELECTORS.origemOnu.wifiChannel,
    wifiChannel5: SELECTORS.origemOnu.wifiChannel5,
  };

  for (const [key, selector] of Object.entries(fields)) {
    const el = document.querySelector(selector) as HTMLInputElement;
    if (el?.value) {
      const val = el.value.trim().toLowerCase();
      if (val !== "" && val !== "auto") {
        (data as Record<string, string | undefined>)[key] = el.value;
      }
    }
  }

  let ipInput = document.querySelector("#id_servicoi-ip") as HTMLInputElement;
  if (!ipInput || !ipInput.value) {
    const serviceTab = Array.from(
      document.querySelectorAll("a.ui-tabs-anchor")
    ).find((el) => el.textContent?.includes("Dados do Serviço")) as HTMLElement;
    if (serviceTab) {
      serviceTab.click();
      await new Promise((r) => setTimeout(r, 300));
      ipInput = document.querySelector("#id_servicoi-ip") as HTMLInputElement;
    }
  }
  if (ipInput?.value) data.ip = ipInput.value;

  return data;
}

export function parseFttxDetails(): Partial<MigrationData> {
  const data: Partial<MigrationData> = {};

  const detalhes = document.querySelector("#detalhes") as HTMLElement;
  if (detalhes) {
    const text = detalhes.innerText;
    const oltMatch = text.match(/OLT:\s*(.*)/i);
    const slotMatch = text.match(/Slot:\s*(.*)/i);
    const ponMatch = text.match(/PON:\s*(.*)/i);
    const addrMatch = text.match(/Addr:\s*(.*)/i);
    const templateMatch = text.match(/ONU Template:\s*(.*)/i);

    if (oltMatch) data.oltNome = oltMatch[1].trim();
    if (addrMatch) {
      const val = addrMatch[1].trim();
      if (val && val.length > 5 && val !== "---------") data.serial = val;
    }
    if (templateMatch) data.templateNome = templateMatch[1].trim();

    if (slotMatch && ponMatch) {
      data.ponLabel = `Slot ${slotMatch[1].trim()} - PON ${ponMatch[1].trim()}`;
    } else if (ponMatch) {
      data.ponLabel = ponMatch[1].trim();
    }
  }

  if (!data.oltNome || !data.serial) {
    const table = document.querySelector("table.tablelist");
    if (table) {
      const rows = Array.from(table.querySelectorAll("tr"));
      rows.forEach((row) => {
        const label = (row.cells[0]?.innerText || "").toUpperCase();
        const value = (row.cells[1]?.innerText || "").trim();

        if (label.includes("OLT:")) data.oltNome = value;
        if (label.includes("PON:")) data.ponLabel = value;
        if (label.includes("ADDR:")) data.serial = value;
      });
    }
  }

  return data;
}

export async function collectOnuData(): Promise<Partial<MigrationData>> {
  const ident =
    (document.querySelector(SELECTORS.origemOnu.ident) as HTMLInputElement)
      ?.value || "";
  const res: Partial<MigrationData> = {
    onuIdOrigem:
      window.location.pathname.match(/\/onu\/(\d+)\/edit/)?.[1] || "",
    templateNome:
      (
        document.querySelector(
          SELECTORS.origemOnu.template
        ) as HTMLSelectElement
      )?.selectedOptions[0]?.text || "",
    ident: ident,
    onuLogin:
      (document.querySelector(SELECTORS.origemOnu.onuLogin) as HTMLInputElement)
        ?.value || "",
    onuPassword:
      (
        document.querySelector(
          SELECTORS.origemOnu.onuPassword
        ) as HTMLInputElement
      )?.value || "",
    wifiSsid:
      (document.querySelector(SELECTORS.origemOnu.wifiSsid) as HTMLInputElement)
        ?.value || "",
    wifiPassword:
      (
        document.querySelector(
          SELECTORS.origemOnu.wifiPassword
        ) as HTMLInputElement
      )?.value || "",
    wifiSsid5:
      (
        document.querySelector(
          SELECTORS.origemOnu.wifiSsid5
        ) as HTMLInputElement
      )?.value || "",
    wifiPassword5:
      (
        document.querySelector(
          SELECTORS.origemOnu.wifiPassword5
        ) as HTMLInputElement
      )?.value || "",
    wifiChannel:
      (
        (
          document.querySelector(
            SELECTORS.origemOnu.wifiChannel
          ) as HTMLInputElement
        )?.value || ""
      ).toLowerCase() === "auto"
        ? ""
        : (
            document.querySelector(
              SELECTORS.origemOnu.wifiChannel
            ) as HTMLInputElement
          )?.value || "",
    wifiChannel5:
      (
        (
          document.querySelector(
            SELECTORS.origemOnu.wifiChannel5
          ) as HTMLInputElement
        )?.value || ""
      ).toLowerCase() === "auto"
        ? ""
        : (
            document.querySelector(
              SELECTORS.origemOnu.wifiChannel5
            ) as HTMLInputElement
          )?.value || "",
  };

  if (ident && ident.length > 5 && ident !== "---------") {
    res.serial = ident;
  }

  return res;
}

export async function goToEditOnu() {
  let btn = document.querySelector(
    SELECTORS.origem.btnEditOnu
  ) as HTMLAnchorElement;

  if (!btn) {
    const tab = (
      Array.from(document.querySelectorAll("a.ui-tabs-anchor")) as HTMLElement[]
    ).find(
      (el) =>
        el.textContent?.includes("FTTx Detalhes") ||
        el.innerText.includes("FTTx Detalhes")
    );
    if (tab) {
      tab.click();
      btn = (await waitForElement(
        SELECTORS.origem.btnEditOnu,
        3000
      )) as HTMLAnchorElement;
    }
  }

  if (btn) {
    btn.target = "_self";
    await clickOrSimulate(
      btn,
      "Ir para Edição de ONU",
      SELECTORS.origem.btnEditOnu
    );
  } else {
    console.warn("Botão de Editar ONU não encontrado!");
  }
}

export async function deauthOnu() {
  console.log("[SGP] Iniciando busca pelo botão de descadastro...");

  let btn = document.querySelector(
    SELECTORS.origemOnu.btnDeauth
  ) as HTMLElement;

  if (!btn) {
    const tab = Array.from(document.querySelectorAll("a.ui-tabs-anchor")).find(
      (el) => el.textContent?.includes("FTTx Detalhes")
    ) as HTMLElement;
    if (tab) {
      tab.click();
      for (let i = 0; i < 10; i++) {
        await new Promise((r) => setTimeout(r, 400));
        btn = document.querySelector(
          SELECTORS.origemOnu.btnDeauth
        ) as HTMLElement;
        if (btn) break;
      }
    }
  }

  if (btn) {
    const currentData = await storage.getMigrationData();
    const serial = (currentData?.serial || "").toUpperCase();
    const isSensitiveModel =
      serial.startsWith("FHTT") || serial.startsWith("NBEL");

    const delay = isSensitiveModel ? 3000 : 1000;
    console.log(
      `[SGP] Modelo detectado: ${isSensitiveModel ? "Sensível (FHTT/NBEL)" : "Normal"}. Delay de segurança: ${delay}ms`
    );

    await new Promise((r) => setTimeout(r, delay));
    console.log("[SGP] Clicando em Descadastrar ONU...");

    if (btn.tagName === "A") (btn as HTMLAnchorElement).target = "_self";

    return clickOrSimulate(
      btn,
      "Descadastrar ONU",
      SELECTORS.origemOnu.btnDeauth
    );
  } else {
    console.error("Botão de Descadastrar não encontrado!");
  }
}

export async function cancelContract(autoSubmit = true) {
  if (document.querySelector(SELECTORS.origemCancel.status)) {
    select2SetByText(SELECTORS.origemCancel.status, "CANCELADO");
  }

  await new Promise((r) => setTimeout(r, 500));

  if (document.querySelector(SELECTORS.origemCancel.motivo)) {
    select2SetValue(SELECTORS.origemCancel.motivo, "14");
  }

  const noteEl = document.querySelector(
    SELECTORS.origemCancel.note
  ) as HTMLTextAreaElement;
  if (noteEl) {
    noteEl.value = "Migração SGP";
    noteEl.dispatchEvent(new Event("input", { bubbles: true }));
    noteEl.dispatchEvent(new Event("change", { bubbles: true }));
  }

  await new Promise((r) => setTimeout(r, 500));
  const btn = (document.querySelector(SELECTORS.origemCancel.btnSave) ||
    document.querySelector('input[name="_save"]') ||
    document.querySelector('input[type="submit"]') ||
    Array.from(
      document.querySelectorAll(
        'button, input[type="submit"], input[type="button"]'
      )
    ).find((el) => {
      const text = (
        el.textContent ||
        (el as HTMLInputElement).value ||
        ""
      ).toLowerCase();
      return text.includes("salvar") || text.includes("cadastrar");
    })) as HTMLInputElement;

  if (btn) {
    if (document.body.innerText.toLowerCase().includes("fidelidade")) {
      btn.style.outline = "3px solid #ffcc00";
      btn.style.boxShadow = "0 0 10px #ffcc00";
    }

    if (autoSubmit) {
      console.log("[SGP] Clicando no botão de salvar cancelamento...");

      const originalConfirm = window.confirm;
      const interceptTimeout = setTimeout(() => {
        window.confirm = originalConfirm;
        console.log("[SGP] Interceptação de confirm restaurada (timeout).");
      }, 6000);

      window.confirm = (message?: string): boolean => {
        const msg = (message || "").toLowerCase();
        const isFidelidadePopup =
          msg.includes("fidelidade") ||
          msg.includes("plano de conta") ||
          msg.includes("multa") ||
          msg.includes("rescis") ||
          msg.includes("cancelamento sem t");

        if (isFidelidadePopup) {
          console.log(
            "[SGP] Popup de fidelidade detectado e confirmado automaticamente:",
            message
          );
          toast.info(
            "Fidelidade ativa ignorada: cancelamento sem título de multa.",
            5000
          );
          clearTimeout(interceptTimeout);
          window.confirm = originalConfirm;
          return true;
        }

        clearTimeout(interceptTimeout);
        window.confirm = originalConfirm;
        return originalConfirm.call(window, message);
      };

      await clickOrSimulate(
        btn,
        "Salvar Cancelamento",
        SELECTORS.origemCancel.btnSave
      );
    } else {
      console.log(
        "[SGP] Modo manual: Formulário de cancelamento preenchido, aguardando clique do usuário."
      );
    }
  } else {
    console.error("[SGP] Botão de salvar não encontrado no cancelamento.");
  }
}

export async function changeLogin(data: MigrationData, autoSubmit = true) {
  const loginEl = document.querySelector(
    SELECTORS.origemLogin.login
  ) as HTMLInputElement;
  const novoLogin =
    data.loginAlterado || (data.loginOriginal ? data.loginOriginal + "1" : "");

  if (loginEl && novoLogin) {
    loginEl.value = novoLogin;
    loginEl.dispatchEvent(new Event("input", { bubbles: true }));
    loginEl.dispatchEvent(new Event("change", { bubbles: true }));

    await new Promise((r) => setTimeout(r, 1000));
    const btn = document.querySelector(
      SELECTORS.origemLogin.btnSave
    ) as HTMLElement;
    if (btn) {
      if (autoSubmit) {
        await clickOrSimulate(
          btn,
          "Salvar Novo Login",
          SELECTORS.origemLogin.btnSave
        );
        const settings = await storage.getUiSettings();
        if (!settings.isSimulationMode) {
          setTimeout(() => {
            if (document.referrer) {
              window.location.href = document.referrer;
            } else {
              window.history.back();
            }
          }, 2000);
        }
      } else {
        console.log(
          "[SGP] Modo manual: Formulário de alteração de login preenchido, aguardando clique do usuário."
        );
      }
    }
  }
}
