import type { MigrationData } from "../types/migration";
import { SELECTORS } from "./selectors";
import { toast } from "./toast";
import { waitForText } from "./waitFor";
import { select2SetByText, select2SetValue } from "./select2";

export const sgp = {
  // --- ORIGEM (.35) ---

  /**
   * Coleta dados básicos do serviço na tela de contrato do SGP Origem
   */
  collectServiceData: (): Partial<MigrationData> => {
    const login = document.querySelector(SELECTORS.origem.login)?.textContent?.trim() || "";
    let serial = (document.querySelector(SELECTORS.origem.serial) as HTMLInputElement)?.value || "";
    const wifiSsid = (document.querySelector(SELECTORS.origem.wifiSsid) as HTMLInputElement)?.value || "";
    const wifiPassword = (document.querySelector(SELECTORS.origem.wifiPassword) as HTMLInputElement)?.value || "";
    const wifiSsid5 = (document.querySelector(SELECTORS.origem.wifiSsid5) as HTMLInputElement)?.value || "";
    const wifiPassword5 = (document.querySelector(SELECTORS.origem.wifiPassword5) as HTMLInputElement)?.value || "";

    const servicoIdOrigem = window.location.pathname.split("/").filter(Boolean).pop() || "";

    // Coleta do div #detalhes (FTTX Detalhes)
    const fttxDetails = sgp.parseFttxDetails();

    // Se não encontrou serial no input, tenta o do #detalhes
    if (!serial && fttxDetails.serial) {
      serial = fttxDetails.serial;
    }

    const data = {
      loginOriginal: login,
      loginAlterado: login + "1",
      serial,
      wifiSsid,
      wifiPassword,
      wifiSsid5,
      wifiPassword5,
      servicoIdOrigem,
      ...fttxDetails,
    };

    console.log("[SGP] Dados do serviço coletados na página principal:", data);
    return data;
  },

  /**
   * Analisa o conteúdo de texto do div #detalhes para extrair informações de OLT e Serial
   */
  parseFttxDetails: (): Partial<MigrationData> => {
    const detailsDiv = document.querySelector("#detalhes");
    if (!detailsDiv) return {};

    const text = (detailsDiv as HTMLElement).innerText;
    const lines = text
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const result: Partial<MigrationData> = {};

    lines.forEach((line) => {
      const upperLine = line.toUpperCase();
      if (upperLine.startsWith("OLT:")) {
        result.oltNome = line.split(":")[1]?.trim();
      } else if (upperLine.startsWith("ADDR:")) {
        result.serial = line.split(":")[1]?.trim();
      } else if (upperLine.startsWith("PON:")) {
        const pon = line.split(":")[1]?.trim();
        // Tenta achar o Slot no mesmo bloco de texto
        const slotLine = lines.find((l) => l.toUpperCase().startsWith("SLOT:"));
        if (slotLine) {
          const slot = slotLine.split(":")[1]?.trim();
          result.ponLabel = `Slot ${slot} - PON ${pon}`;
        } else {
          result.ponLabel = `PON ${pon}`;
        }
      }
    });

    // Tenta extrair OLT ID se houver link para OLT dentro do detalhes
    const oltLink = detailsDiv.querySelector('a[href*="/admin/network/olt/"]') as HTMLAnchorElement;
    if (oltLink) {
      const match = oltLink.href.match(/\/olt\/(\d+)\//);
      if (match) result.oltId = match[1];
    }

    return result;
  },

  /**
   * Coleta dados detalhados da ONU na página de edição da ONU
   */
  collectOnuData: (): Partial<MigrationData> => {
    const templateNome = (document.querySelector(`${SELECTORS.origemOnu.template} option:checked`) as HTMLOptionElement)?.text || "";
    const ident = (document.querySelector(SELECTORS.origemOnu.ident) as HTMLInputElement)?.value || "";
    const onuLogin = (document.querySelector(SELECTORS.origemOnu.onuLogin) as HTMLInputElement)?.value || "";
    const onuPassword = (document.querySelector(SELECTORS.origemOnu.onuPassword) as HTMLInputElement)?.value || "";
    const wifiSsid = (document.querySelector(SELECTORS.origemOnu.wifiSsid) as HTMLInputElement)?.value || "";
    const wifiPassword = (document.querySelector(SELECTORS.origemOnu.wifiPassword) as HTMLInputElement)?.value || "";
    const wifiSsid5 = (document.querySelector(SELECTORS.origemOnu.wifiSsid5) as HTMLInputElement)?.value || "";
    const wifiPassword5 = (document.querySelector(SELECTORS.origemOnu.wifiPassword5) as HTMLInputElement)?.value || "";
    const wifiChannel = (document.querySelector(SELECTORS.origemOnu.wifiChannel) as HTMLInputElement)?.value || "";
    const wifiChannel5 = (document.querySelector(SELECTORS.origemOnu.wifiChannel5) as HTMLInputElement)?.value || "";

    // Coleta do div #detalhes (FTTX Detalhes) que geralmente está na página de edição
    const fttxDetails = sgp.parseFttxDetails();

    const data = {
      templateNome,
      ident,
      onuLogin,
      onuPassword,
      wifiSsid,
      wifiPassword,
      wifiSsid5,
      wifiPassword5,
      wifiChannel,
      wifiChannel5,
      ...fttxDetails,
    };

    console.log("[SGP] Dados da ONU coletados na página de edição:", data);
    return data;
  },

  /**
   * Navega para a página de edição da ONU
   */
  goToEditOnu: async () => {
    let btn = document.querySelector(SELECTORS.origem.btnEditOnu) as HTMLAnchorElement;

    if (!btn) {
      console.log("[SGP] Botão de editar não encontrado. Tentando abrir aba FTTx Detalhes...");
      const tab = Array.from(document.querySelectorAll("a.ui-tabs-anchor")).find((el) => el.textContent?.includes("FTTx Detalhes")) as HTMLElement;
      if (tab) {
        tab.click();
        await new Promise((r) => setTimeout(r, 800)); // Aguarda carregar
        btn = document.querySelector(SELECTORS.origem.btnEditOnu) as HTMLAnchorElement;
      }
    }

    if (btn) {
      btn.setAttribute("target", "_blank");
      btn.click();
    } else toast.error("Botão de Editar ONU não encontrado. Certifique-se de que a aba FTTx Detalhes está aberta.");
  },

  /**
   * Descadastra da OLT com override de window.confirm
   */
  deauthOnu: async () => {
    console.log("[SGP] Aguardando 2 segundos para evitar erro de requisição muito rápida no SGP...");
    await new Promise((r) => setTimeout(r, 300));

    // Override confirm via external script to avoid CSP inline script block
    const script = document.createElement("script");
    script.src = chrome.runtime.getURL("inject.js");
    (document.head || document.documentElement).appendChild(script);

    // Pequena espera para o script carregar e executar o override
    await new Promise((resolve) => setTimeout(resolve, 100));

    const handleDeauthAction = async () => {
      let btn = document.querySelector(SELECTORS.origemOnu.btnDeauth) as HTMLElement;

      if (!btn) {
        console.log("[SGP] Botão de descadastrar não encontrado. Tentando abrir aba FTTx Detalhes...");
        const tab = Array.from(document.querySelectorAll("a.ui-tabs-anchor")).find((el) => el.textContent?.includes("FTTx Detalhes")) as HTMLElement;
        if (tab) {
          tab.click();

          // Espera até 4 segundos pelo botão aparecer (checa a cada 400ms)
          for (let i = 0; i < 10; i++) {
            await new Promise((r) => setTimeout(r, 400));
            btn = document.querySelector(SELECTORS.origemOnu.btnDeauth) as HTMLElement;
            if (btn) break;
          }
        }
      }

      if (btn) {
        console.log("[SGP] Botão de descadastrar encontrado! Removendo target e clicando...");
        if (btn.tagName === "A") {
          (btn as HTMLAnchorElement).removeAttribute("target");
        }

        // Pequeno delay para garantir que event listeners estejam prontos
        await new Promise((r) => setTimeout(r, 400));
        btn.click();
      } else {
        toast.error("Botão de Descadastrar não encontrado! Certifique-se de que a aba FTTx Detalhes está aberta ou a ONU já foi descadastrada.");
      }
    };

    await handleDeauthAction();
  },

  /**
   * Preenche formulário de cancelamento no .35
   */
  cancelContract: async () => {
    if (document.querySelector(SELECTORS.origemCancel.status)) {
      select2SetByText(SELECTORS.origemCancel.status, "CANCELADO");
    }

    // Aguarda o SGP carregar campos dinâmicos (como o Motivo) após mudar o Status
    await new Promise((r) => setTimeout(r, 500));

    if (document.querySelector(SELECTORS.origemCancel.motivo)) {
      select2SetValue(SELECTORS.origemCancel.motivo, "14"); // MIGRAÇÃO SGP
    }

    const noteEl = document.querySelector(SELECTORS.origemCancel.note) as HTMLTextAreaElement;
    if (noteEl) {
      noteEl.value = "Migração SGP";
      noteEl.dispatchEvent(new Event("input", { bubbles: true }));
      noteEl.dispatchEvent(new Event("change", { bubbles: true }));
      noteEl.dispatchEvent(new Event("blur", { bubbles: true }));
    }

    await new Promise((r) => setTimeout(r, 300));

    const btn = document.querySelector(SELECTORS.origemCancel.btnSave) as HTMLInputElement;
    if (btn) btn.click();
  },

  /**
   * Preenche formulário de alteração de login no .35
   */
  changeLogin: async (data: MigrationData) => {
    console.log("[sgp] Looking for login element with selector:", SELECTORS.origemLogin.login);
    let loginEl = document.querySelector(SELECTORS.origemLogin.login) as HTMLInputElement;

    // Fallback: busca qualquer input de texto que não seja hidden e tenha "login" no name ou id
    if (!loginEl) {
      console.log("[sgp] Login element not found by selector, trying fallback...");
      loginEl = Array.from(document.querySelectorAll('input:not([type="hidden"])')).find((i) => {
        const input = i as HTMLInputElement;
        const nameMatch = input.name?.toLowerCase().includes("login");
        const idMatch = input.id?.toLowerCase().includes("login");
        return nameMatch || idMatch;
      }) as HTMLInputElement;
    }

    const novoLogin = data.loginAlterado || (data.loginOriginal ? data.loginOriginal + "1" : "");
    console.log("[sgp] Resolved loginEl:", loginEl, "novoLogin:", novoLogin);

    if (loginEl && novoLogin) {
      console.log("[sgp] Filling login field with:", novoLogin);
      loginEl.focus();
      loginEl.value = novoLogin;
      loginEl.dispatchEvent(new Event("input", { bubbles: true }));
      loginEl.dispatchEvent(new Event("change", { bubbles: true }));
      loginEl.dispatchEvent(new Event("blur", { bubbles: true }));

      // Disparos mínimos para que hooks visuais atualizem, sem engarrafar
      await new Promise((r) => setTimeout(r, 100));

      const btn = document.querySelector(SELECTORS.origemLogin.btnSave) as HTMLElement;
      if (btn) {
        console.log("[sgp] Clicando em salvar login");
        btn.click();

        // Envia de volta assim que a requisição começa para cortar o carregamento lento do SGP
        setTimeout(() => {
          console.log("[sgp] O sistema demora a processar. Retornando forçadamente...");
          window.history.back();
        }, 500);
      }
    } else {
      console.error("Campo de login não encontrado ou loginAlterado vazio");
    }
  },

  /**
   * Busca e clica no link do serial da ONU na tabela de desautorizadas
   */
  searchAndClickOnu: async (serial: string) => {
    const serialBusca = (serial || "").toUpperCase().trim();
    if (!serialBusca) {
      console.warn("[SGP] Serial não informado.");
      return;
    }

    console.log(`[SGP] Buscando serial: ${serialBusca}...`);
    const links = Array.from(document.querySelectorAll(SELECTORS.destino.unauthLinks)) as HTMLAnchorElement[];
    const targetLink = links.find((a) => a.innerText.trim().toUpperCase().includes(serialBusca));

    if (targetLink) {
      console.log(`[SGP] Serial ${serialBusca} encontrado!`);
      targetLink.style.outline = "4px dashed #ff00ff";
      targetLink.style.backgroundColor = "rgba(255, 0, 255, 0.3)";
      targetLink.scrollIntoView({ behavior: "smooth", block: "center" });

      await new Promise((r) => setTimeout(r, 500));
      targetLink.click();
      return true;
    } else {
      const msg = `Serial ${serialBusca} não encontrado na tabela.`;
      console.warn(`[SGP] ${msg}`);
      toast.error(msg);
      return false;
    }
  },

  /**
   * Automatiza a seleção da OLT e aciona a busca
   */
  autoSelectUnauthOnu: async (data: MigrationData) => {
    const select = document.querySelector(SELECTORS.destino.oltSelect) as HTMLSelectElement;
    if (!select || !data.oltNome) {
      alert("Seletor de OLT não encontrado. Certifique-se de estar na aba de provisionamento.");
      return;
    }

    const normalizedOlt = data.oltNome.toUpperCase().trim();
    const option = Array.from(select.options).find((opt) => opt.text.toUpperCase().includes(normalizedOlt));

    if (option) {
      console.log(`[SGP] Selecionando OLT: ${option.text}`);
      select.value = option.value;
      select.dispatchEvent(new Event("change", { bubbles: true }));

      // A busca automática foi removida a pedido do usuário devido à instabilidade do tempo de carregamento do SGP.
      // Agora o usuário deve usar o botão manual de "Buscar ONU na Tabela" após a lista carregar.
    } else {
      toast.error(`OLT "${data.oltNome}" não encontrada na lista.`);
    }
  },

  // --- DESTINO (.53) ---

  /**
   * Preenche o formulário de autorização da ONU no SGP Destino
   */
  fillAuthOnu: async (data: MigrationData) => {
    console.log("[SGP] Iniciando preenchimento automático com dados:", data);

    // 1. Seleciona PON (precisaria do ponLabel para ser preciso, ou operador faz)
    if (data.ponLabel) {
      console.log("[SGP] Tentando selecionar PON:", data.ponLabel);
      select2SetByText(SELECTORS.destinoAuth.pon, data.ponLabel);
    }

    // 2. Template (Heurística baseada no Serial se não tiver template coletado)
    const serial = (data.serial || "").toUpperCase();
    const isALCL = serial.startsWith("ALCL");
    const isNBEL = serial.startsWith("NBEL");
    const isFHTT = serial.startsWith("FHTT");

    let templateId = "";
    if (isALCL) templateId = "1";
    else if (isNBEL) templateId = "100014";
    else if (isFHTT) templateId = "3";

    if (templateId) {
      console.log("[SGP] Selecionando Template ID:", templateId);
      select2SetValue(SELECTORS.destinoAuth.template, templateId);
    }

    // 3. Modo de Acesso
    let accessMode = "2"; // Default PPPoE
    if (isFHTT) accessMode = "1"; // Bridge para Fiberhome

    console.log("[SGP] Selecionando Modo de Acesso:", accessMode);
    select2SetValue(SELECTORS.destinoAuth.mode, accessMode);

    // 4. Contrato Login (Autocomplete) - Só preenche se estiver vazio
    const autocomplete = document.querySelector(SELECTORS.destinoAuth.serviceAutocomplete) as HTMLInputElement;
    const serviceHidden = document.querySelector(SELECTORS.destinoAuth.serviceHidden) as HTMLInputElement;
    const alreadySelected = serviceHidden?.value || autocomplete?.value;

    if (autocomplete && data.loginOriginal && !alreadySelected) {
      console.log("[SGP] Buscando no Autocomplete:", data.loginOriginal);
      const typeLogin = async (text: string) => {
        autocomplete.value = text;
        autocomplete.dispatchEvent(new Event("input", { bubbles: true }));
        autocomplete.dispatchEvent(new Event("keydown", { bubbles: true }));
        autocomplete.dispatchEvent(new Event("keyup", { bubbles: true }));
      };

      await typeLogin(data.loginOriginal);

      try {
        // Aguarda aparecer a opção no dropdown
        const option = await waitForText(".ui-autocomplete li", data.loginOriginal, 3000);
        (option as HTMLElement).click();
        console.log("[SGP] Opção de contrato selecionada no autocomplete.");
      } catch {
        console.warn("[SGP] Erro no autocomplete, tentando busca parcial...");
        await typeLogin(data.loginOriginal.substring(0, 5));
        try {
          const option = await waitForText(".ui-autocomplete li", data.loginOriginal, 3000);
          (option as HTMLElement).click();
        } catch {
          console.error("[SGP] Não foi possível selecionar o contrato no autocomplete.");
        }
      }
    }

    // Aguarda um pouco para os scripts da página processarem as mudanças de template/modo
    await new Promise((r) => setTimeout(r, 800));

    // Reforça o Modo de Acesso (SGP às vezes sobrescreve após mudar template)
    console.log("[SGP] Reforçando Modo de Acesso:", accessMode);
    select2SetValue(SELECTORS.destinoAuth.mode, accessMode);

    // 5. Preenchimento de Campos de Texto
    const fieldsMap: Record<string, string> = {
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
      if (!value) continue;
      const el = document.querySelector(selector) as HTMLInputElement;
      if (el) {
        console.log(`[SGP] Preenchendo campo ${selector} com "${value}"`);
        el.value = value;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
        el.dispatchEvent(new Event("blur", { bubbles: true }));
      } else {
        console.warn(`[SGP] Campo não encontrado para o seletor: ${selector}`);
      }
    }
  },

  /**
   * Clica no botão de TL1 para Alcatel
   */
  activateClient: async () => {
    if (document.querySelector(SELECTORS.destinoActivate.status)) {
      select2SetByText(SELECTORS.destinoActivate.status, "ATIVO");
    }

    await new Promise((r) => setTimeout(r, 500));

    const noteEl = document.querySelector(SELECTORS.destinoActivate.note) as HTMLTextAreaElement;
    if (noteEl) {
      noteEl.value = "Migração concluída - SGP";
      noteEl.dispatchEvent(new Event("input", { bubbles: true }));
      noteEl.dispatchEvent(new Event("change", { bubbles: true }));
      noteEl.dispatchEvent(new Event("blur", { bubbles: true }));
    }

    await new Promise((r) => setTimeout(r, 300));

    const btn = document.querySelector(SELECTORS.destinoActivate.btnSave) as HTMLInputElement;
    if (btn) btn.click();
  },

  sendTl1: async () => {
    let btn = document.querySelector(SELECTORS.tl1.btnAdd) as HTMLElement;

    if (!btn) {
      // Tenta abrir a aba FTTx Detalhes primeiro
      console.log("[SGP] Botão TL1 não encontrado. Tentando abrir aba FTTx Detalhes...");
      const tab = Array.from(document.querySelectorAll("a.ui-tabs-anchor")).find((el) => el.textContent?.includes("FTTx Detalhes")) as HTMLElement;
      if (tab) {
        tab.click();
        await new Promise((r) => setTimeout(r, 800)); // Aguarda carregar
        btn = document.querySelector(SELECTORS.tl1.btnAdd) as HTMLElement;
      }
    }

    if (!btn) {
      // Busca alternativa por texto
      btn = Array.from(document.querySelectorAll("a.button")).find((el) => el.textContent?.toLowerCase().includes("tl1") && el.textContent?.toLowerCase().includes("enviar")) as HTMLElement;
    }

    if (btn) {
      console.log("[SGP] Clicando no botão TL1:", btn);
      btn.click();
    }
  },

  /**
   * Realiza a busca automática no campo de busca do topo da página
   */
  autoSearchLogin: (login: string) => {
    const input = document.querySelector("#id_clientebusca") as HTMLInputElement;
    const select = document.querySelector("#id_clientebuscatipo") as HTMLSelectElement;

    if (input && select) {
      console.log("[SGP] Executando busca automática para:", login);
      input.value = login;
      select.value = "login";

      // Dispara eventos para o SGP notar a mudança
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));

      // Tenta encontrar o botão de busca (lupa) que geralmente fica ao lado
      const parent = input.parentElement;
      const btn = parent?.querySelector("a, button, .ui-button, img") as HTMLElement;

      if (btn) {
        console.log("[SGP] Botão de busca encontrado, clicando...");
        btn.click();
      } else {
        // Se não achar botão, tenta submeter o formulário ou dar Enter
        const form = input.closest("form");
        if (form) {
          form.submit();
        } else {
          console.log("[SGP] Botão não encontrado, tentando disparar Enter.");
          input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, keyCode: 13 }));
        }
      }
    }
  },
};
