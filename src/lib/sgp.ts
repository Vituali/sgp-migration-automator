import type { MigrationData } from "../types/migration";
import { SELECTORS } from "./selectors";
import { toast } from "./toast";

import { select2SetValue, select2SetByText } from "./select2";
import { storage } from "./storage";


/**
 * Aguarda um elemento aparecer no DOM (simples polling)
 */
export async function waitForElement(selector: string, timeout = 5000): Promise<HTMLElement | null> {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const el = document.querySelector(selector);
    if (el) return el as HTMLElement;
    await new Promise((r) => setTimeout(r, 200));
  }
  return null;
}

export async function waitForText(selector: string, text: string, timeout = 5000): Promise<HTMLElement | null> {
  const start = Date.now();
  const checkText = text.toLowerCase();
  while (Date.now() - start < timeout) {
    const elements = document.querySelectorAll(selector);
    const target = Array.from(elements).find((el) => el.textContent?.toLowerCase().includes(checkText));
    if (target) return target as HTMLElement;
    await new Promise((r) => setTimeout(r, 200));
  }
  return null;
}

/**
 * Clica em um elemento ou simula o clique se o modo simulação estiver ativo
 */
async function clickOrSimulate(el: HTMLElement | HTMLInputElement | null, actionName: string) {
  if (!el) return;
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
  el.click();
}


const cleanName = (raw: string): string => {
  if (!raw) return "";
  let name = raw;
  // Remove "Cliente ID: 12345 :" ou "Cliente ID 12345 :" ou "ID: 12345 :"
  name = name.replace(/Cliente\s*(ID)?[:]?\s*\d+\s*[:]?\s*/i, "");
  // Captura apenas o que vem antes de CPF/CNPJ, Contratos, etc
  name = name.split(/CPF\/CNPJ|Contratos|Endereço|Contatos|Ativos:/i)[0];
  // Remove prefixos e colons soltos
  name = name.replace(/Nome\/Razão\s*Social/i, "");
  name = name.replace(/^[\s:]+/, "");
  return name.trim();
};

export const sgp = {
  // --- COLETA (ORIGEM .35) ---

  collectServiceData: async (): Promise<Partial<MigrationData>> => {
    const data: Partial<MigrationData> = {
      loginOriginal: (document.querySelector(SELECTORS.origem.login) as HTMLElement)?.innerText.trim() || "",
      servicoIdOrigem: window.location.pathname.match(/\/internet\/(\d+)\//)?.[1] || "",
      contratoIdOrigem: (document.querySelector('a[href*="/admin/contrato/"]') as HTMLAnchorElement)?.href.match(/\/contrato\/(\d+)\//)?.[1] || "",
      nomeCliente: "",
    };

    // Tentar capturar o nome de forma mais precisa
    const allLabels = Array.from(document.querySelectorAll('td, span, b, label'));
    const nameLabel = allLabels.find(el => el.textContent?.includes("Nome/Razão Social"));
    if (nameLabel) {
       const parent = nameLabel.closest('tr') || nameLabel.parentElement;
       const raw = parent?.querySelector('td:last-child, span, b')?.textContent || "";
       data.nomeCliente = cleanName(raw);
    }
    if (!data.nomeCliente) {
       const raw = (document.querySelector('.nome_cliente, .box-title, h1, h2, #id_cliente_descr') as HTMLElement)?.innerText || "";
       data.nomeCliente = cleanName(raw);
    }

    // Tentar pegar o Serial (Addr) na página principal se estiver visível
    const allCells = Array.from(document.querySelectorAll('td, span, b'));
    const addrCell = allCells.find(el => el.textContent?.includes("Addr:"));
    if (addrCell) {
      const parent = addrCell.closest('tr') || addrCell.parentElement;
      const val = parent?.querySelector('td:last-child, span.blue_bold, b:last-child')?.textContent?.trim();
      if (val && val.length > 5) data.serial = val;
    }

    const serialInput = document.querySelector(SELECTORS.origem.serial) as HTMLInputElement;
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
      if (el?.value) (data as any)[key] = el.value;
    }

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
      if (addrMatch) data.serial = addrMatch[1].trim();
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
        rows.forEach(row => {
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
    return {
      onuIdOrigem: window.location.pathname.match(/\/onu\/(\d+)\/edit/)?.[1] || "",
      templateNome: (document.querySelector(SELECTORS.origemOnu.template) as HTMLSelectElement)?.selectedOptions[0]?.text || "",
      ident: (document.querySelector(SELECTORS.origemOnu.ident) as HTMLInputElement)?.value || "",
      onuLogin: (document.querySelector(SELECTORS.origemOnu.onuLogin) as HTMLInputElement)?.value || "",
      onuPassword: (document.querySelector(SELECTORS.origemOnu.onuPassword) as HTMLInputElement)?.value || "",
      wifiSsid: (document.querySelector(SELECTORS.origemOnu.wifiSsid) as HTMLInputElement)?.value || "",
      wifiPassword: (document.querySelector(SELECTORS.origemOnu.wifiPassword) as HTMLInputElement)?.value || "",
      wifiSsid5: (document.querySelector(SELECTORS.origemOnu.wifiSsid5) as HTMLInputElement)?.value || "",
      wifiPassword5: (document.querySelector(SELECTORS.origemOnu.wifiPassword5) as HTMLInputElement)?.value || "",
      wifiChannel: (document.querySelector(SELECTORS.origemOnu.wifiChannel) as HTMLInputElement)?.value || "",
      wifiChannel5: (document.querySelector(SELECTORS.origemOnu.wifiChannel5) as HTMLInputElement)?.value || "",
    };
  },

  // --- AÇÕES (ORIGEM .35) ---

  goToEditOnu: async () => {
    let btn = document.querySelector(SELECTORS.origem.btnEditOnu) as HTMLAnchorElement;

    if (!btn) {
      // Tenta abrir a aba FTTx Detalhes primeiro
      const tab = (Array.from(document.querySelectorAll("a.ui-tabs-anchor")) as HTMLElement[]).find((el) => 
        el.textContent?.includes("FTTx Detalhes") || el.innerText.includes("FTTx Detalhes")
      );
      if (tab) {
        tab.click();
        // Espera botão aparecer
        btn = await waitForElement(SELECTORS.origem.btnEditOnu, 3000) as HTMLAnchorElement;
      }
    }

    if (btn) {
      btn.target = "_self";
      await clickOrSimulate(btn, "Ir para Edição de ONU");
    } else {
      console.warn("Botão de Editar ONU não encontrado!");
    }
  },

  deauthOnu: async () => {
    console.log("[SGP] Aguardando 1 segundo para evitar erro de requisição muito rápida no SGP...");
    await new Promise((r) => setTimeout(r, 1000));

    let btn = document.querySelector(SELECTORS.origemOnu.btnDeauth) as HTMLElement;

    if (!btn) {
      // Tenta abrir a aba FTTx Detalhes primeiro
      const tab = Array.from(document.querySelectorAll("a.ui-tabs-anchor")).find((el) => el.textContent?.includes("FTTx Detalhes")) as HTMLElement;
      if (tab) {
        tab.click();
        // Espera botão aparecer (descadastro pode ser lento)
        for (let i = 0; i < 10; i++) {
          await new Promise((r) => setTimeout(r, 400));
          btn = document.querySelector(SELECTORS.origemOnu.btnDeauth) as HTMLElement;
          if (btn) break;
        }
      }
    }

    if (btn) {
      console.log("[SGP] Clicando em Descadastrar ONU...");
      (btn as HTMLAnchorElement).target = "_self";
      // Pequeno delay para garantir que event listeners estejam prontos
      await new Promise((r) => setTimeout(r, 800));
      await clickOrSimulate(btn as HTMLElement, "Descadastrar ONU");
    } else {

      console.error("Botão de Descadastrar não encontrado!");
    }
  },

  cancelContract: async () => {
    if (document.querySelector(SELECTORS.origemCancel.status)) {
      select2SetByText(SELECTORS.origemCancel.status, "CANCELADO");
    }

    await new Promise((r) => setTimeout(r, 500));

    if (document.querySelector(SELECTORS.origemCancel.motivo)) {
      select2SetValue(SELECTORS.origemCancel.motivo, "14"); // MIGRAÇÃO SGP
    }

    const noteEl = document.querySelector(SELECTORS.origemCancel.note) as HTMLTextAreaElement;
    if (noteEl) {
      noteEl.value = "Migração SGP";
      noteEl.dispatchEvent(new Event("input", { bubbles: true }));
      noteEl.dispatchEvent(new Event("change", { bubbles: true }));
    }

    await new Promise((r) => setTimeout(r, 500));
    const btn = (document.querySelector(SELECTORS.origemCancel.btnSave) || 
                 document.querySelector('input[name="_save"]') || 
                 document.querySelector('input[type="submit"]')) as HTMLInputElement;
                 
    if (btn) {
      console.log("[SGP] Clicando no botão de salvar cancelamento...");
      await clickOrSimulate(btn, "Salvar Cancelamento");
    } else {

      console.error("[SGP] Botão de salvar não encontrado no cancelamento.");
    }
  },

  changeLogin: async (data: MigrationData) => {
    let loginEl = document.querySelector(SELECTORS.origemLogin.login) as HTMLInputElement;
    const novoLogin = data.loginAlterado || (data.loginOriginal ? data.loginOriginal + "1" : "");

    if (loginEl && novoLogin) {
      loginEl.value = novoLogin;
      loginEl.dispatchEvent(new Event("input", { bubbles: true }));
      loginEl.dispatchEvent(new Event("change", { bubbles: true }));

      await new Promise((r) => setTimeout(r, 300));
      const btn = document.querySelector(SELECTORS.origemLogin.btnSave) as HTMLElement;
      if (btn) {
        await clickOrSimulate(btn, "Salvar Novo Login");
        // Não volta se for simulação para o usuário ver o resultado do preenchimento
        const settings = await storage.getUiSettings();
        if (!settings.isSimulationMode) {
          setTimeout(() => window.history.back(), 500);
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
        const isVisible = indicator && (indicator as HTMLElement).style.display !== "none";
        if (!isVisible || Date.now() - start > timeoutMs) {
          clearInterval(check);
          setTimeout(resolve, 500);
        }
      }, 300);
    });
  },

  autoSelectUnauthOnu: async (data: MigrationData) => {
    console.log("[SGP] Chamando autoSelectUnauthOnu...");
    const select = document.querySelector(SELECTORS.destino.oltSelect) as HTMLSelectElement;
    if (!select) {
      console.error("[SGP] Seletor de OLT não encontrado:", SELECTORS.destino.oltSelect);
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
        await new Promise(r => setTimeout(r, 500));
    }

    const options = Array.from(select.options);
    const option = options.find((opt) => (opt.text || "").toUpperCase().includes(normalizedOlt));

    if (option) {
      console.log(`[SGP] Selecionando OLT: ${option.text} (Valor: ${option.value})`);
      if (select.value !== option.value) {
        select.value = option.value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        // Após trocar a OLT, o SGP costuma levar um tempo para carregar a tabela via AJAX
        await sgp.waitAjax(8000);
        await new Promise(r => setTimeout(r, 1000));
      }
      return true;
    } else {
      console.warn(`[SGP] OLT "${normalizedOlt}" não encontrada nas ${options.length} opções do select.`);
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
        const links = Array.from(table.querySelectorAll('a[href*="/auth/onu/"]')) as HTMLAnchorElement[];
        return links.find(a => (a.innerText || "").toUpperCase().includes((serial || "").toUpperCase()) ||
          (a.closest('tr')?.innerText || "").toUpperCase().includes((serial || "").toUpperCase()));
    };

    // Tenta encontrar a ONU inicial
    let target = findOnu();

    // Se não encontrar, tenta clicar no botão Atualizar e esperar
    if (!target) {
        console.log("[SGP] ONU não encontrada de imediato. Tentando atualizar a lista...");
        const refreshBtn = document.querySelector(SELECTORS.destino.btnRefreshUnauth) as HTMLElement;
        if (refreshBtn) {
            console.log("[SGP] Botão Atualizar encontrado. Clicando...");
            refreshBtn.click();
            await sgp.waitAjax(5000);
            await new Promise(r => setTimeout(r, 1500));
            target = findOnu();
        }
    }

    // Se ainda não encontrou, faz um pequeno loop de tentativas (retry)
    if (!target) {
        console.log("[SGP] Fazendo mais algumas tentativas de busca...");
        for (let i = 0; i < 5; i++) {
            await new Promise(r => setTimeout(r, 1500));
            target = findOnu();
            if (target) break;

            const refreshBtn = document.querySelector(SELECTORS.destino.btnRefreshUnauth) as HTMLElement;
            if (refreshBtn) refreshBtn.click();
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

  fillAuthOnu: async (data: MigrationData) => {
    console.log("[SGP] Iniciando preenchimento do formulário de provisionamento...");

    // 1. Selecionar PON por texto (ex: "Slot 1 - PON 6")
    if (data.ponLabel) {
      console.log("[SGP] Selecionando PON:", data.ponLabel);
      select2SetByText(SELECTORS.destinoAuth.pon, data.ponLabel);
    }

    const serial = (data.serial || "").toUpperCase();

    // 2. Mapeamento de Template baseado no Serial
    let templateId = "";
    if (serial.startsWith("ALCL")) templateId = "1";
    else if (serial.startsWith("NBEL")) templateId = "100014";
    else if (serial.startsWith("FHTT")) templateId = "3";

    if (templateId) {
      console.log("[SGP] Selecionando Template ID:", templateId);
      select2SetValue(SELECTORS.destinoAuth.template, templateId);
    }

    // 3. Modo de Acesso (Bridge para FH, PPPoE para Nokia/Ncore)
    let accessMode = (serial.startsWith("FHTT") || serial.startsWith("NBEL")) ? "1" : "2";
    select2SetValue(SELECTORS.destinoAuth.mode, accessMode);

    // 4. Autocomplete do Serviço (Login)
    const autocomplete = document.querySelector(SELECTORS.destinoAuth.serviceAutocomplete) as HTMLInputElement;
    const hidden = document.querySelector(SELECTORS.destinoAuth.serviceHidden) as HTMLInputElement;

    if (autocomplete && data.loginOriginal) {
      if (hidden && hidden.value && hidden.value !== "0" && hidden.value !== "") {
        console.log("[SGP] Serviço já selecionado (ID:", hidden.value, "). Pulando busca por autocomplete.");
      } else {
        console.log("[SGP] Preenchendo autocomplete do serviço:", data.loginOriginal);
        autocomplete.focus();
        autocomplete.value = data.loginOriginal;
        
        // Disparar sequência de eventos para engañar o jQuery UI
        const events = ["focus", "input", "keydown", "keypress", "keyup"];
        for (const name of events) {
          autocomplete.dispatchEvent(new Event(name, { bubbles: true }));
          await new Promise(r => setTimeout(r, 50));
        }

        // Aguarda o resultado do autocomplete aparecer e clica nele de forma robusta
        console.log("[SGP] Buscando item no menu de autocomplete...");
        // Tenta encontrar o item que contém o login de forma mais flexível
        const item = await waitForText(".ui-menu-item, .ui-autocomplete .ui-menu-item", data.loginOriginal || "", 6000);
        
        if (item) {
          console.log("[SGP] Item do autocomplete encontrado. Simulando seleção...");
          // Clica no link ou no div dentro do item
          const clickTarget = item.querySelector("a, div") || item;
          
          clickTarget.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
          clickTarget.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
          (clickTarget as HTMLElement).click();
          
          // Alguns SGPs precisam de um delay antes do change
          await new Promise(r => setTimeout(r, 800));
          
          // Trigger change no hidden field se existir
          if (hidden) {
            console.log("[SGP] Forçando evento change no campo oculto do serviço.");
            hidden.dispatchEvent(new Event("change", { bubbles: true }));
          }
        } else {
          console.warn("[SGP] Item do autocomplete não encontrado para o login:", data.loginOriginal);
          toast.warning(`Não encontrei "${data.loginOriginal}" na busca. Por favor, selecione manualmente.`);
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
    };

    for (const [selector, value] of Object.entries(fieldsMap)) {
      const el = document.querySelector(selector) as HTMLInputElement | HTMLSelectElement;
      if (el && value) {
        // Sanitização para campos numéricos (evita erro de "value 'auto' cannot be parsed")
        let finalValue = value;
        if (el instanceof HTMLInputElement && el.type === 'number') {
          if (value.toLowerCase() === 'auto' || isNaN(Number(value))) {
            finalValue = "0"; 
          }
        }

        try {
          el.value = finalValue;
          el.dispatchEvent(new Event("input", { bubbles: true }));
          el.dispatchEvent(new Event("change", { bubbles: true }));
        } catch (err) {
          console.warn(`[SGP] Erro ao preencher campo ${selector}:`, err);
        }
        
        // Se for um select ou select2, tentamos forçar o visual via ponte também
        if (selector.includes("channel") || el instanceof HTMLSelectElement) {
          select2SetValue(selector, value);
        }
      }
    }

    // 6. Verificar e tentar mostrar o botão de cadastrar (caso esteja oculto por validação falha)
    setTimeout(() => {
      const btn = document.querySelector(SELECTORS.destinoAuth.btnCadastrar) as HTMLElement;
      if (btn) {
        console.log("[SGP] Botão de cadastrar encontrado. Garantindo visibilidade...");
        btn.style.display = "inline-block";
        btn.style.visibility = "visible";
        btn.style.opacity = "1";
        
        // Se o botão estiver dentro de um wrapper oculto
        const wrapper = btn.closest(".form-actions, .submit-row");
        if (wrapper) {
          (wrapper as HTMLElement).style.display = "block";
          (wrapper as HTMLElement).style.visibility = "visible";
        }
      } else {
         console.warn("[SGP] Botão de cadastrar não encontrado pelo seletor:", SELECTORS.destinoAuth.btnCadastrar);
      }
      
      const hiddenVal = (document.querySelector(SELECTORS.destinoAuth.serviceHidden) as HTMLInputElement)?.value;
      console.log("[SGP] Valor final do campo oculto (serviço):", hiddenVal);
    }, 1500);
  },

  activateClient: async () => {
    console.log("[SGP] Iniciando ativação do cliente...");
    
    if (document.querySelector(SELECTORS.destinoActivate.status)) {
      select2SetByText(SELECTORS.destinoActivate.status, "ATIVO");
      setTimeout(() => select2SetValue(SELECTORS.destinoActivate.status, "1"), 50);
    }
    
    const noteEl = document.querySelector(SELECTORS.destinoActivate.note) as HTMLTextAreaElement;
    if (noteEl) {
      noteEl.value = "Migração concluída - SGP";
      noteEl.dispatchEvent(new Event("input", { bubbles: true }));
    }

    // Delay mínimo para o SGP processar os eventos do Select2 e Note
    await new Promise((r) => setTimeout(r, 150));
    
    const btn = document.querySelector(SELECTORS.destinoActivate.btnSave) as HTMLInputElement;
    if (btn) {
      console.log("[SGP] Salvando ativação...");
      await clickOrSimulate(btn, "Salvar Ativação");
    }
  },

  sendTl1: async () => {
    const btn = document.querySelector(SELECTORS.tl1.btnAdd) as HTMLElement;
    if (btn) {
      await clickOrSimulate(btn, "Executar TL1");
    }
  },

  autoSearchLogin: (login: string) => {
    const input = document.querySelector("#id_clientebusca") as HTMLInputElement;
    const select = document.querySelector("#id_clientebuscatipo") as HTMLSelectElement;
    if (input && select) {
      input.value = login;
      select.value = "login";
      input.dispatchEvent(new Event("change", { bubbles: true }));
      const btn = input.parentElement?.querySelector("a, button") as HTMLElement;
      if (btn) btn.click();
    }
  },

  /**
   * Busca o ID do cliente via endpoint de autocomplete (mais rápido que carregar a página de busca)
   */
  findClientViaAutocomplete: async (term: string, baseUrl: string): Promise<string | null> => {
    try {
      console.log(`[SGP] Buscando "${term}" via autocomplete em ${baseUrl}...`);
      const resp = await fetch(`${baseUrl}/public/autocomplete/ClienteAutocomplete?term=${encodeURIComponent(term)}`);
      if (!resp.ok) {
        console.warn(`[SGP] Erro na resposta do autocomplete: ${resp.status}`);
        return null;
      }
      const data = await resp.json();
      if (Array.isArray(data) && data.length > 0) {
        console.log(`[SGP] Cliente encontrado via autocomplete! ID: ${data[0].id}`);
        return String(data[0].id);
      }
      console.log(`[SGP] Nenhum resultado para "${term}" no autocomplete.`);
    } catch (err) {
      console.error("[SGP] Falha ao consultar endpoint de autocomplete:", err);
    }
    return null;
  },
};
