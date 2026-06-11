import type { MigrationData } from "../types/migration";
import { SELECTORS } from "./selectors";
import { toast } from "./toast";

import { select2SetValue, select2SetByText } from "./select2";
import { storage } from "./storage";

/**
 * Aguarda um elemento aparecer no DOM (simples polling)
 */
export async function waitForElement(
  selector: string,
  timeout = 5000
): Promise<HTMLElement | null> {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const el = document.querySelector(selector);
    if (el) return el as HTMLElement;
    await new Promise((r) => setTimeout(r, 200));
  }
  return null;
}

export async function waitForText(
  selector: string,
  text: string,
  timeout = 5000,
  strict = false
): Promise<HTMLElement | null> {
  const start = Date.now();
  const checkText = text.toLowerCase();
  const escapedText = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`\\b${escapedText}\\b`, "i");

  while (Date.now() - start < timeout) {
    const elements = document.querySelectorAll(selector);
    const target = Array.from(elements).find((el) => {
      const t = el.textContent?.toLowerCase() || "";
      return strict ? regex.test(t) : t.includes(checkText);
    });
    if (target) return target as HTMLElement;
    await new Promise((r) => setTimeout(r, 200));
  }
  return null;
}

/**
 * Clica em um elemento ou simula o clique se o modo simulação estiver ativo
 * @param el Elemento a clicar
 * @param actionName Nome da ação para logging
 * @param selector Seletor CSS para cliques via Main World
 * @param isMasterEnabled Opcional: já-checado isMasterEnabled para evitar async call
 */
export async function clickOrSimulate(
  el: HTMLElement | HTMLInputElement | null,
  actionName: string,
  selector?: string,
  isMasterEnabled?: boolean
) {
  if (!el) return;

  // Se isMasterEnabled foi passado, usa direto (evita async call)
  let masterOff = isMasterEnabled === false;

  // Caso contrário, faz a chamada assíncrona (compatibilidade com código antigo)
  if (isMasterEnabled === undefined) {
    const settings = await storage.getUiSettings();
    masterOff = settings.isMasterEnabled === false;
  }

  // Bloqueio Global: Apenas se a extensão estiver totalmente desligada (Master OFF)
  if (masterOff) {
    console.log(`[SGP] Clique ignorado (Extensão MASTER OFF): ${actionName}`);
    return;
  }

  // Verificar modo simulação (sempre precisa fetch)
  const settings = await storage.getUiSettings();
  if (settings.isSimulationMode) {
    console.log(`[SIMULAÇÃO] Clique bloqueado: ${actionName}`);
    toast.info(`[MODO SIMULAÇÃO] Clique evitado: ${actionName}`, 4000);
    // Destaque visual
    const htmlEl = el as HTMLElement;
    htmlEl.style.outline = "4px solid #f38ba8";
    htmlEl.style.boxShadow = "0 0 20px #f38ba8, inset 0 0 10px #f38ba8";
    htmlEl.style.transition = "all 0.3s ease";
    return;
  }

  const href = (el as HTMLAnchorElement).href || "";
  const hasOnclick = el.hasAttribute("onclick");

  // Medição de latência do clique para diagnóstico
  const t0 = Date.now();
  let usedMainWorld = false;

  // Se for um link javascript ou tiver onclick, usamos a ponte do Main World para evitar erro de CSP
  if (selector && (href.startsWith("javascript:") || hasOnclick)) {
    usedMainWorld = true;
    console.log(
      `[SGP] Ignorando CSP: Clicando via Main World em: ${actionName}`
    );
    window.dispatchEvent(
      new CustomEvent("SGP_CLICK_ELEMENT", { detail: { selector } })
    );
  } else {
    console.log(`[SGP] Executando click direto: ${actionName}`);
    el.click();
  }

  // Logar duração observada até aqui (apenas para diagnóstico local)
  const duration = Date.now() - t0;
  console.log(
    `[SGP] Duração do método clickOrSimulate para '${actionName}': ${duration}ms (mainWorld: ${usedMainWorld})`
  );
}

const cleanName = (raw: string): string => {
  if (!raw) return "";
  let name = raw;
  // Remove "Cliente ID: 12345 :" e variações
  name = name.replace(/Cliente\s*(ID)?[:]?\s*\d+\s*[:]?\s*/i, "");
  // Remove quebras de linha e excesso de espaços
  name = name.replace(/\r?\n|\r/g, " ").replace(/\s+/g, " ");
  // Remove labels que costumam aparecer ANTES do nome
  name = name.replace(
    /Nome\/Razão\s*Social|Serviço\s*[:|-]?|Servico\s*[:|-]?/i,
    ""
  );

  // Captura apenas o que vem antes de labels que costumam aparecer DEPOIS do nome
  name = name.split(
    /CPF\/CNPJ|Documento:|Contratos|Endereço|Contatos|Ativos:|Inviabilizados|Cancelados|Opções|IDContrato|IDCliente/i
  )[0];

  // Remove prefixos e colons soltos
  name = name.replace(/^[\s:-]+/, "");

  // Se o resultado contiver palavras de sistema sozinhas ou termos de busca do SGP, limpa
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

export const sgp = {
  clickInMainWorld: async (el: HTMLElement | null, selector?: string) => {
    if (!el) return;
    if (selector) {
      console.log(`[SGP] Forçando clique via Main World em: ${selector}`);
      window.dispatchEvent(
        new CustomEvent("SGP_CLICK_ELEMENT", { detail: { selector } })
      );
      return;
    }
    return clickOrSimulate(el, "Clique Manual/Automático", selector);
  },

  // --- COLETA (ORIGEM .35) ---

  collectServiceData: async (): Promise<Partial<MigrationData>> => {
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

    // Tenta coletar o ID do cliente na origem (.35)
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

    // Tentar capturar o nome via label direta (mais seguro para evitar dashboards)
    const allLabels = Array.from(
      document.querySelectorAll("td, span, b, label, div")
    );
    const nameLabel = allLabels.find((el) => {
      const text = el.textContent || "";
      // Evita elementos que contém muitos labels de busca juntos (comum em formulários de busca)
      return (
        text.includes("Nome/Razão Social") &&
        !text.includes("IDContrato") &&
        !text.includes("IDCliente")
      );
    });
    if (nameLabel) {
      const parent = nameLabel.closest("tr") || nameLabel.parentElement;
      if (parent) {
        // Pega todo o texto do elemento pai e extrai o que vem depois do label
        const fullText = parent.textContent || "";
        const match = fullText.match(/Nome\/Razão\s*Social\s*:\s*([^|]+)/i);
        if (match && match[1]) {
          data.nomeCliente = cleanName(match[1]);
        }
      }
    }

    // --- COLETA ADICIONAL PARA COMODATO (Aba Vendas) ---
    if (window.location.pathname.includes("/vendas/")) {
      const salesRow = Array.from(document.querySelectorAll("tr")).find(
        (r) =>
          r.textContent?.includes("Opções") && r.textContent?.includes("Ativo")
      );
      if (salesRow) {
        // O login do cliente no SGP costuma estar dentro de um link que leva ao serviço
        const loginLink = salesRow.querySelector(
          'a[href*="/servicos/internet/"]'
        ) as HTMLAnchorElement;
        if (loginLink) {
          data.loginOriginal = loginLink.textContent?.trim() || "";
        }

        const cells = Array.from(salesRow.querySelectorAll("td"));
        if (cells.length > 5) {
          // Se não achou pelo link, tenta pegar da célula, mas evitamos a última que é o funcionário
          if (!data.loginOriginal) {
            // Geralmente o login é uma das células centrais, vamos tentar ser mais conservador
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
      // Tenta seletores específicos na ordem de probabilidade de acerto
      const selectors = [
        ".box-title",
        "h1.page-header",
        ".nome_cliente b",
        "#id_cliente_descr",
        ".breadcrumb-item.active",
      ];

      for (const sel of selectors) {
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

    // Tentar capturar o CPF/CNPJ de forma limpa
    const documentoLabel = allLabels.find((el) => {
      const text = el.textContent || "";
      return (
        (text.includes("CPF/CNPJ") || text.includes("Documento:")) &&
        !text.includes("IDContrato")
      );
    });
    if (documentoLabel) {
      const parent =
        documentoLabel.closest("tr") || documentoLabel.parentElement;
      const rowText = (parent?.textContent || "").trim();

      // 1. Tenta CPF/CNPJ formatado
      const formattedMatch = rowText.match(
        /(\d{3}\.\d{3}\.\d{3}-\d{2})|(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/
      );
      if (formattedMatch) {
        data.documentoCliente = formattedMatch[0].replace(/[^\d]/g, "");
      } else {
        // 2. Tenta sequência limpa de 11 ou 14 dígitos
        const cleanMatch = rowText.match(/\b\d{11}\b|\b\d{14}\b/);
        if (cleanMatch) {
          data.documentoCliente = cleanMatch[0];
        } else {
          // Fallback final: apenas limpa o texto ao redor do label se tudo falhar, mas sem sujar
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

    // Tentar pegar o Serial (Addr) na página principal se estiver visível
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

    // Coleta WiFi básica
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

    // Coleta o IP se disponível
    let ipInput = document.querySelector("#id_servicoi-ip") as HTMLInputElement;
    if (!ipInput || !ipInput.value) {
      // Tenta clicar na aba "Dados do Serviço" se não encontrar o IP de cara
      const serviceTab = Array.from(
        document.querySelectorAll("a.ui-tabs-anchor")
      ).find((el) =>
        el.textContent?.includes("Dados do Serviço")
      ) as HTMLElement;
      if (serviceTab) {
        serviceTab.click();
        // Pequena espera para o conteúdo da aba aparecer se for carregamento dinâmico
        await new Promise((r) => setTimeout(r, 300));
        ipInput = document.querySelector("#id_servicoi-ip") as HTMLInputElement;
      }
    }
    if (ipInput?.value) data.ip = ipInput.value;

    return data;
  },

  parseFttxDetails: (): Partial<MigrationData> => {
    const data: Partial<MigrationData> = {};

    // 1. Tentar formato de lista de texto chapado (comum em Nokia/Ncore)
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

      // Constrói um ponLabel amigável: "Slot X - PON Y"
      if (slotMatch && ponMatch) {
        data.ponLabel = `Slot ${slotMatch[1].trim()} - PON ${ponMatch[1].trim()}`;
      } else if (ponMatch) {
        data.ponLabel = ponMatch[1].trim();
      }
    }

    // 2. Fallback para formato de tabela clássico (sempre tenta se faltar algo)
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
  },

  collectOnuData: async (): Promise<Partial<MigrationData>> => {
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
        (
          document.querySelector(
            SELECTORS.origemOnu.onuLogin
          ) as HTMLInputElement
        )?.value || "",
      onuPassword:
        (
          document.querySelector(
            SELECTORS.origemOnu.onuPassword
          ) as HTMLInputElement
        )?.value || "",
      wifiSsid:
        (
          document.querySelector(
            SELECTORS.origemOnu.wifiSsid
          ) as HTMLInputElement
        )?.value || "",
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
  },

  // --- AÇÕES (ORIGEM .35) ---

  goToEditOnu: async () => {
    let btn = document.querySelector(
      SELECTORS.origem.btnEditOnu
    ) as HTMLAnchorElement;

    if (!btn) {
      // Tenta abrir a aba FTTx Detalhes primeiro
      const tab = (
        Array.from(
          document.querySelectorAll("a.ui-tabs-anchor")
        ) as HTMLElement[]
      ).find(
        (el) =>
          el.textContent?.includes("FTTx Detalhes") ||
          el.innerText.includes("FTTx Detalhes")
      );
      if (tab) {
        tab.click();
        // Espera botão aparecer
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
  },

  deauthOnu: async () => {
    console.log("[SGP] Iniciando busca pelo botão de descadastro...");

    let btn = document.querySelector(
      SELECTORS.origemOnu.btnDeauth
    ) as HTMLElement;

    if (!btn) {
      // Tenta abrir a aba FTTx Detalhes primeiro
      const tab = Array.from(
        document.querySelectorAll("a.ui-tabs-anchor")
      ).find((el) => el.textContent?.includes("FTTx Detalhes")) as HTMLElement;
      if (tab) {
        tab.click();
        // Espera botão aparecer (descadastro pode ser lento)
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
      // NOVO: Ajuste de timer dinâmico baseado no modelo da ONU (FHTT/NBEL precisam de mais tempo)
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

      // Força o target para _self para evitar popups/abas novas que o SGP tenta abrir
      if (btn.tagName === "A") (btn as HTMLAnchorElement).target = "_self";

      // Enviamos o seletor exato para a ponte do Main World processar
      return clickOrSimulate(
        btn,
        "Descadastrar ONU",
        SELECTORS.origemOnu.btnDeauth
      );
    } else {
      console.error("Botão de Descadastrar não encontrado!");
    }
  },

  cancelContract: async (autoSubmit = true) => {
    if (document.querySelector(SELECTORS.origemCancel.status)) {
      select2SetByText(SELECTORS.origemCancel.status, "CANCELADO");
    }

    await new Promise((r) => setTimeout(r, 500));

    if (document.querySelector(SELECTORS.origemCancel.motivo)) {
      select2SetValue(SELECTORS.origemCancel.motivo, "14"); // MIGRAÇÃO SGP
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
      // Se houver mensagem de fidelidade, dá um pequeno destaque ao botão
      if (document.body.innerText.toLowerCase().includes("fidelidade")) {
        btn.style.outline = "3px solid #ffcc00";
        btn.style.boxShadow = "0 0 10px #ffcc00";
      }

      if (autoSubmit) {
        console.log("[SGP] Clicando no botão de salvar cancelamento...");

        // Intercepta window.confirm temporariamente para lidar com o popup de fidelidade
        // bugada (ex: fidelidade infinita sem plano de conta cadastrado).
        // Nesses casos, o SGP exibe um confirm perguntando se deseja cancelar sem gerar
        // o título de multa — aqui confirmamos automaticamente para prosseguir.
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
            return true; // Equivalente a clicar "Continuar sem plano de conta"
          }

          // Para qualquer outro confirm, restaura e executa o nativo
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
  },

  changeLogin: async (data: MigrationData, autoSubmit = true) => {
    const loginEl = document.querySelector(
      SELECTORS.origemLogin.login
    ) as HTMLInputElement;
    const novoLogin =
      data.loginAlterado ||
      (data.loginOriginal ? data.loginOriginal + "1" : "");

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
          // Não volta se for simulação para o usuário ver o resultado do preenchimento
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
  },

  // --- DESTINO (.53) ---

  waitAjax: async (timeoutMs = 10000) => {
    return new Promise((resolve) => {
      const start = Date.now();
      const check = setInterval(() => {
        const indicator = document.querySelector("#ajax-indicator");
        const isVisible =
          indicator && (indicator as HTMLElement).style.display !== "none";
        if (!isVisible || Date.now() - start > timeoutMs) {
          clearInterval(check);
          setTimeout(resolve, 500);
        }
      }, 300);
    });
  },

  autoSelectUnauthOnu: async (data: MigrationData) => {
    console.log("[SGP] Chamando autoSelectUnauthOnu...");
    const select = document.querySelector(
      SELECTORS.destino.oltSelect
    ) as HTMLSelectElement;
    if (!select) {
      console.error(
        "[SGP] Seletor de OLT não encontrado:",
        SELECTORS.destino.oltSelect
      );
      toast.error("Seletor de OLT não encontrado.");
      return false;
    }

    const normalizedOlt = (data.oltNome || "").toUpperCase().trim();
    if (!normalizedOlt) {
      console.error("[SGP] Nome da OLT não coletado (oltNome está vazio).");
      toast.error("Nome da OLT não encontrado nos dados coletados.");
      return false;
    }

    // Aguarda opções carregarem caso o select esteja vazio ou apenas com placeholder
    for (let i = 0; i < 15; i++) {
      const currentOptions = Array.from(select.options);
      if (currentOptions.length > 1) break;
      console.log("[SGP] Aguardando opções da OLT carregarem...");
      await new Promise((r) => setTimeout(r, 500));
    }

    const options = Array.from(select.options);
    const option = options.find((opt) =>
      (opt.text || "").toUpperCase().includes(normalizedOlt)
    );

    if (option) {
      console.log(
        `[SGP] Selecionando OLT: ${option.text} (Valor: ${option.value})`
      );
      if (select.value !== option.value) {
        select.value = option.value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        // Após trocar a OLT, o SGP costuma levar um tempo para carregar a tabela via AJAX
        await sgp.waitAjax(8000);
        await new Promise((r) => setTimeout(r, 1000));
      }
      return true;
    } else {
      console.warn(
        `[SGP] OLT "${normalizedOlt}" não encontrada nas ${options.length} opções do select.`
      );
      toast.error(`OLT "${data.oltNome}" não encontrada na lista.`);
      return false;
    }
  },

  searchAndClickOnu: async (serial: string) => {
    console.log("[SGP] Chamando searchAndClickOnu para serial:", serial);
    if (!serial) {
      console.error("[SGP] Serial vazio para busca.");
      return false;
    }

    const findOnu = () => {
      const table = document.querySelector(SELECTORS.destino.unauthTable);
      if (!table) return null;
      const links = Array.from(
        table.querySelectorAll('a[href*="/auth/onu/"]')
      ) as HTMLAnchorElement[];
      return links.find(
        (a) =>
          (a.innerText || "")
            .toUpperCase()
            .includes((serial || "").toUpperCase()) ||
          (a.closest("tr")?.innerText || "")
            .toUpperCase()
            .includes((serial || "").toUpperCase())
      );
    };

    // Tenta encontrar a ONU inicial
    let target = findOnu();

    // Se não encontrar, tenta clicar no botão Atualizar e esperar
    if (!target) {
      console.log(
        "[SGP] ONU não encontrada de imediato. Tentando atualizar a lista..."
      );
      const refreshBtn = document.querySelector(
        SELECTORS.destino.btnRefreshUnauth
      ) as HTMLElement;
      if (refreshBtn) {
        console.log("[SGP] Botão Atualizar encontrado. Clicando...");
        await clickOrSimulate(
          refreshBtn,
          "Atualizar Lista ONU",
          SELECTORS.destino.btnRefreshUnauth
        );
        await sgp.waitAjax(5000);
        await new Promise((r) => setTimeout(r, 1500));
        target = findOnu();
      }
    }

    // Se ainda não encontrou, faz um pequeno loop de tentativas (retry)
    if (!target) {
      console.log("[SGP] Fazendo mais algumas tentativas de busca...");
      for (let i = 0; i < 5; i++) {
        await new Promise((r) => setTimeout(r, 1500));
        target = findOnu();
        if (target) break;

        const refreshBtn = document.querySelector(
          SELECTORS.destino.btnRefreshUnauth
        ) as HTMLElement;
        if (refreshBtn)
          await clickOrSimulate(
            refreshBtn,
            "Atualizar Lista ONU (Retry)",
            SELECTORS.destino.btnRefreshUnauth
          );
      }
    }

    if (target) {
      console.log("[SGP] ONU encontrada! Clicando...");
      await clickOrSimulate(target, "Selecionar ONU na Tabela");
      return true;
    }

    console.warn(`[SGP] ONU com serial ${serial} não encontrada na tabela.`);
    toast.error(`ONU com serial ${serial} não encontrada.`);
    return false;
  },

  fillAuthOnu: async (data: MigrationData, autoSubmit = true) => {
    if (
      (window as unknown as { _sgp_auth_filling?: boolean })._sgp_auth_filling
    )
      return;
    (window as unknown as { _sgp_auth_filling?: boolean })._sgp_auth_filling =
      true;

    console.log(
      "[SGP] Iniciando preenchimento do formulário de provisionamento..."
    );

    return new Promise<void>((resolve) => {
      const executeFill = async () => {
        // 1. Selecionar PON por texto (ex: "Slot 1 - PON 6")
        if (data.ponLabel) {
          console.log("[SGP] Selecionando PON:", data.ponLabel);
          select2SetByText(SELECTORS.destinoAuth.pon, data.ponLabel);
        }

        const serial = (data.serial || "").toUpperCase();

        // 2. Seleção de Template (Prioridade p/ IDs conhecidos)
        let templateId = "";
        if (serial.startsWith("ALCL")) templateId = "1";
        else if (serial.startsWith("NBEL")) templateId = "100014";
        else if (serial.startsWith("FHTT")) templateId = "3";

        if (templateId) {
          console.log("[SGP] Selecionando template por ID:", templateId);
          select2SetValue(SELECTORS.destinoAuth.template, templateId);
        } else if (data.templateNome) {
          console.log(
            "[SGP] Tentando selecionar template por nome:",
            data.templateNome
          );
          select2SetByText(SELECTORS.destinoAuth.template, data.templateNome);
        }

        // 3. Modo de Acesso (2 = PPPoE/Router, 1 = Bridge para Fiberhome/NBEL)
        // Pequeno delay pois a troca de template pode disparar AJAX que reseta o modo
        await new Promise((r) => setTimeout(r, 600));
        const isFiberhome =
          serial.startsWith("FHTT") || serial.startsWith("NBEL");
        const targetMode = isFiberhome ? "1" : "2";
        console.log(
          `[SGP] Definindo Modo de Acesso como ${isFiberhome ? "Bridge (1)" : "Router/PPPoE (2)"}`
        );
        select2SetValue(SELECTORS.destinoAuth.mode, targetMode);

        // 4. Autocomplete do Serviço (Login)
        const autocomplete = document.querySelector(
          SELECTORS.destinoAuth.serviceAutocomplete
        ) as HTMLInputElement;
        const hidden = document.querySelector(
          SELECTORS.destinoAuth.serviceHidden
        ) as HTMLInputElement;

        if (autocomplete && data.loginOriginal) {
          if (!hidden || !hidden.value || hidden.value === "0") {
            autocomplete.focus();
            autocomplete.value = data.loginOriginal;
            const events = ["focus", "input", "keydown", "keypress", "keyup"];
            for (const name of events) {
              autocomplete.dispatchEvent(new Event(name, { bubbles: true }));
            }
            const item = await waitForText(
              ".ui-menu-item",
              data.loginOriginal || "",
              4000,
              true
            );
            if (item) {
              const clickTarget = item.querySelector("a, div") || item;
              (clickTarget as HTMLElement).click();
              await new Promise((r) => setTimeout(r, 500));
            }
          }
        }

        // 5. Preenchimento de Campos Técnicos
        const fieldsMap: Record<string, string | undefined> = {
          [SELECTORS.destinoAuth.description]: data.loginOriginal,
          [SELECTORS.destinoAuth.onuLogin]: data.onuLogin,
          [SELECTORS.destinoAuth.onuPassword]: data.onuPassword,
          [SELECTORS.destinoAuth.wifiSsid]: data.wifiSsid,
          [SELECTORS.destinoAuth.wifiPassword]: data.wifiPassword,
          [SELECTORS.destinoAuth.wifiSsid5]: data.wifiSsid5,
          [SELECTORS.destinoAuth.wifiPassword5]: data.wifiPassword5,
          [SELECTORS.destinoAuth.wifiChannel]: data.wifiChannel,
          [SELECTORS.destinoAuth.wifiChannel5]: data.wifiChannel5,
          [SELECTORS.destinoAuth.ip]: data.ip,
        };

        for (const [selector, value] of Object.entries(fieldsMap)) {
          const el = document.querySelector(selector) as
            | HTMLInputElement
            | HTMLSelectElement;
          if (el && value) {
            const finalValue =
              el instanceof HTMLInputElement &&
              el.type === "number" &&
              (value.toLowerCase() === "auto" || isNaN(Number(value)))
                ? "0"
                : value;

            // Usar ponte para Select2 ou seletor de canal
            if (
              selector.includes("channel") ||
              el instanceof HTMLSelectElement ||
              selector === SELECTORS.destinoAuth.ip
            ) {
              window.dispatchEvent(
                new CustomEvent("SGP_SELECT2_SET_VALUE", {
                  detail: { selector, value: finalValue },
                })
              );
            } else {
              el.value = finalValue;
              el.dispatchEvent(new Event("input", { bubbles: true }));
              el.dispatchEvent(new Event("change", { bubbles: true }));
            }
          }
        }

        // 6. Finalização e Clique
        const isSensitive =
          serial.startsWith("FHTT") || serial.startsWith("NBEL");
        const submitDelay = isSensitive ? 2500 : 2500;
        console.log(
          `[SGP] Modelo ONU: ${isSensitive ? "Sensível (FHTT/NBEL)" : "Normal"}. Aguardando ${submitDelay}ms para estabilizar antes de cadastrar...`
        );

        setTimeout(async () => {
          // Verifica se há algum erro visível antes de clicar
          const errorMsg = document.querySelector(
            ".alert-error, .alert-danger, .errorlist"
          )?.textContent;
          if (errorMsg) {
            console.error("[SGP] Erro detectado no formulário:", errorMsg);
            delete (window as unknown as { _sgp_auth_filling?: boolean })
              ._sgp_auth_filling;
            return;
          }

          const btn = document.querySelector(
            SELECTORS.destinoAuth.btnCadastrar
          ) as HTMLElement;
          if (btn) {
            btn.style.display = "inline-block";
            btn.style.visibility = "visible";
            btn.classList.remove("disabled", "hidden");

            if (autoSubmit) {
              console.log("[SGP] Tentando Cadastrar/Salvar...");
              await clickOrSimulate(
                btn,
                "Provisionar ONU",
                SELECTORS.destinoAuth.btnCadastrar
              );
            } else {
              console.log(
                "[SGP] Modo manual: Formulário preenchido, aguardando clique do usuário."
              );
            }
          }
          delete (window as unknown as { _sgp_auth_filling?: boolean })
            ._sgp_auth_filling;
          resolve();
        }, submitDelay);
      };

      executeFill().catch((err) => {
        console.error("Error executing fillAuthOnu:", err);
        delete (window as unknown as { _sgp_auth_filling?: boolean })
          ._sgp_auth_filling;
        resolve();
      });
    });
  },

  activateClient: async (autoSubmit = true) => {
    console.log("[SGP] Iniciando ativação do cliente...");

    if (document.querySelector(SELECTORS.destinoActivate.status)) {
      select2SetByText(SELECTORS.destinoActivate.status, "ATIVO");
      setTimeout(
        () => select2SetValue(SELECTORS.destinoActivate.status, "1"),
        50
      );
    }

    const noteEl = document.querySelector(
      SELECTORS.destinoActivate.note
    ) as HTMLTextAreaElement;
    if (noteEl) {
      noteEl.value = "Migração concluída - SGP";
      noteEl.dispatchEvent(new Event("input", { bubbles: true }));
    }

    // Reduzido para 250ms (de 500ms) - ainda suficiente para Select2 processar
    await new Promise((r) => setTimeout(r, 250));

    const btn = document.querySelector(
      SELECTORS.destinoActivate.btnSave
    ) as HTMLInputElement;
    if (btn) {
      if (autoSubmit) {
        console.log("[SGP] Salvando ativação...");
        await clickOrSimulate(
          btn,
          "Salvar Ativação",
          SELECTORS.destinoActivate.btnSave
        );
      } else {
        console.log(
          "[SGP] Modo manual: Formulário de ativação preenchido, aguardando clique do usuário."
        );
      }
    } else {
      console.warn("[SGP] Botão de salvar não encontrado!");
    }
  },

  sendTl1: async () => {
    const btn = document.querySelector(SELECTORS.tl1.btnAdd) as HTMLElement;
    if (btn) {
      await clickOrSimulate(btn, "Executar TL1", SELECTORS.tl1.btnAdd);
    }
  },

  autoSearchLogin: (login: string) => {
    const input = document.querySelector(
      "#id_clientebusca"
    ) as HTMLInputElement;
    const select = document.querySelector(
      "#id_clientebuscatipo"
    ) as HTMLSelectElement;
    if (input && select) {
      input.value = login;
      select.value = "login";
      input.dispatchEvent(new Event("change", { bubbles: true }));
      const btn = input.parentElement?.querySelector(
        "a, button"
      ) as HTMLElement;
      if (btn) btn.click();
    }
  },

  autoSearchContract: (contractId: string, retry = 0) => {
    const input = document.querySelector(
      "#id_clientebusca"
    ) as HTMLInputElement;
    const select = document.querySelector(
      "#id_clientebuscatipo"
    ) as HTMLSelectElement;

    // Se estiver no .35 e não achou os campos, tenta de novo algumas vezes (pode estar carregando via AJAX)
    if (!input && retry < 8 && window.location.host.includes("35")) {
      // Se nem estamos na página de serviços e não encontramos o input, redireciona de primeira!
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
      setTimeout(() => sgp.autoSearchContract(contractId, retry + 1), 400);
      return;
    }

    if (input && select) {
      // 1. Configura o tipo de busca (Contrato ou ID)
      const options = Array.from(select.options).map((o) => o.value);
      let targetValue = "login";
      if (options.includes("id")) targetValue = "id";
      else if (options.includes("contrato")) targetValue = "contrato";

      select.value = targetValue;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      // Tenta forçar via Select2 se estiver ativo
      select2SetValue("#id_clientebuscatipo", targetValue);

      // 2. Preenche o valor da busca (Pequeno delay para o SGP processar a troca de tipo se houver ajax)
      setTimeout(async () => {
        input.value = contractId;
        input.focus();
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
        input.dispatchEvent(new Event("keyup", { bubbles: true }));

        // 3. Tenta encontrar e clicar no botão de busca OU selecionar no autocomplete (Polling)
        let foundAutocomplete = false;
        const maxAttempts = 15; // 15 * 200ms = 3 segundos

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
      // Se não encontrou os campos de busca e não estamos no .35, ou excedeu retries, redireciona para a busca no .35
      window.location.href = `http://201.158.20.35:8000/admin/servicos/internet/list/?id=${contractId}&botao_consulta=Consultar&ext_auto_enter=true`;
    }
  },

  /**
   * Busca o ID do cliente via endpoint de autocomplete (mais rápido que carregar a página de busca)
   */
  findClientViaAutocomplete: async (
    term: string,
    baseUrl: string,
    clientName?: string,
    clientDoc?: string
  ): Promise<string | null> => {
    try {
      console.log(
        `[SGP] Buscando "${term}" via autocomplete em ${baseUrl}... (Doc: ${clientDoc})`
      );
      const url = `${baseUrl}/public/autocomplete/ClienteAutocomplete?term=${encodeURIComponent(term)}`;

      const result = await new Promise<{
        success: boolean;
        data?: Array<{
          id?: string | number;
          value?: string | number;
          label?: string;
        }>;
        error?: string;
      }>((resolve) => {
        chrome.runtime.sendMessage(
          { type: "FETCH_AUTOCOMPLETE", url },
          (response) => {
            resolve(response);
          }
        );
      });

      if (!result || !result.success) {
        console.warn(`[SGP] Falha no fetch via background: ${result?.error}`);
        return null;
      }

      const data = result.data;
      if (Array.isArray(data) && data.length > 0) {
        // PRIORIDADE NA BUSCA (REGRAS ESTRITAS):

        // 1. Match de Documento (CPF/CNPJ) - CONFIANÇA TOTAL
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

        // 2. Fallback de Documento (se clientDoc foi passado mas term é login)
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

        // 3. Match exato no campo "Login: term"
        const escapedTerm = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regexLogin = new RegExp(`Login:\\s*${escapedTerm}($|\\s|-)`, "i");
        const regexWord = new RegExp(`\\b${escapedTerm}\\b`, "i");

        let match =
          data.find((item) => regexLogin.test(item.label || "")) ||
          data.find((item) => regexWord.test(item.label || ""));

        // 4. Se não achou pelo login mas temos o nome, tenta pelo nome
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

        // 5. Fallback Final: Se for o único resultado e for numérico, confia no ID se bater com o nome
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
  },
};
