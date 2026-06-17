import type { MigrationData } from "../../types/migration";
import { SELECTORS } from "../selectors";
import { clickOrSimulate } from "./clickUtils";
import { waitForText } from "./waitFor";
import { select2SetValue, select2SetByText } from "../select2";
import { toast } from "../toast";

export async function waitAjax(timeoutMs = 10000) {
  return new Promise<void>((resolve) => {
    const start = Date.now();
    const check = setInterval(() => {
      const indicator = document.querySelector("#ajax-indicator");
      const isVisible =
        indicator && (indicator as HTMLElement).style.display !== "none";
      if (!isVisible || Date.now() - start > timeoutMs) {
        clearInterval(check);
        setTimeout(() => resolve(), 500);
      }
    }, 300);
  });
}

export async function autoSelectUnauthOnu(data: MigrationData) {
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
      await waitAjax(8000);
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
}

export async function searchAndClickOnu(serial: string) {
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

  let target = findOnu();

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
      await waitAjax(5000);
      await new Promise((r) => setTimeout(r, 1500));
      target = findOnu();
    }
  }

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
}

export async function fillAuthOnu(data: MigrationData, autoSubmit = true) {
  if ((window as unknown as { _sgp_auth_filling?: boolean })._sgp_auth_filling)
    return;
  (window as unknown as { _sgp_auth_filling?: boolean })._sgp_auth_filling =
    true;

  console.log(
    "[SGP] Iniciando preenchimento do formulário de provisionamento..."
  );

  return new Promise<void>((resolve) => {
    const executeFill = async () => {
      if (data.ponLabel) {
        console.log("[SGP] Selecionando PON:", data.ponLabel);
        select2SetByText(SELECTORS.destinoAuth.pon, data.ponLabel);
      }

      const serial = (data.serial || "").toUpperCase();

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

      await new Promise((r) => setTimeout(r, 600));
      const isFiberhome =
        serial.startsWith("FHTT") || serial.startsWith("NBEL");
      const targetMode = isFiberhome ? "1" : "2";
      console.log(
        `[SGP] Definindo Modo de Acesso como ${isFiberhome ? "Bridge (1)" : "Router/PPPoE (2)"}`
      );
      select2SetValue(SELECTORS.destinoAuth.mode, targetMode);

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

      const isSensitive =
        serial.startsWith("FHTT") || serial.startsWith("NBEL");
      const submitDelay = isSensitive ? 2500 : 2500;
      console.log(
        `[SGP] Modelo ONU: ${isSensitive ? "Sensível (FHTT/NBEL)" : "Normal"}. Aguardando ${submitDelay}ms para estabilizar antes de cadastrar...`
      );

      setTimeout(async () => {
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
}

export async function activateClient(autoSubmit = true) {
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
}

export async function sendTl1() {
  const btn = document.querySelector(SELECTORS.tl1.btnAdd) as HTMLElement;
  if (btn) {
    await clickOrSimulate(btn, "Executar TL1", SELECTORS.tl1.btnAdd);
  }
}
