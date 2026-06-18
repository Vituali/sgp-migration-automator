import { toast } from "../../../lib/toast";

import type { MigrationData } from "../../../types/migration";

export const waitForElement = (
  selector: string,
  timeout = 5000
): Promise<HTMLElement> => {
  return new Promise((resolve, reject) => {
    const el = document.querySelector(selector) as HTMLElement;
    if (el) return resolve(el);

    const start = Date.now();
    const interval = setInterval(() => {
      const found = document.querySelector(selector) as HTMLElement;
      if (found) {
        clearInterval(interval);
        resolve(found);
      } else if (Date.now() - start > timeout) {
        clearInterval(interval);
        reject(new Error(`Timeout`));
      }
    }, 250);
  });
};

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

export const saveComodatoForm = (contractId?: string) => {
  const doc = getDocument();
  const btnSalvar = doc.querySelector(
    '.submit-row input[name="_save"]'
  ) as HTMLInputElement;
  if (btnSalvar) {
    if (contractId) {
      sessionStorage.setItem("comodato_saved_contract_id", String(contractId));
      console.log(
        `[Comodato] Marcando contrato ${contractId} como salvo no sessionStorage.`
      );
    }
    btnSalvar.dispatchEvent(
      new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
        view: window,
      })
    );
    toast.success("Salvando...");
  } else {
    toast.error("Botão de Salvar não encontrado.");
  }
};

export const finalizeComodatoForm = (
  collectedData: MigrationData,
  uiSettings: { isFullyAutomatic: boolean } | null,
  hasErrors: boolean
) => {
  const doc = getDocument();
  if (!hasErrors) {
    toast.success("Campos preenchidos! Escolha o contrato e clique em Salvar.");

    const contratoIdOrigem =
      collectedData?.searchContractId ||
      collectedData?.contratoIdOrigem ||
      collectedData?.contratoInfoOrigem?.id;
    let selectedContractAutomatically = false;

    if (contratoIdOrigem && !isNaN(Number(contratoIdOrigem))) {
      const origId = Number(contratoIdOrigem);
      const PreferredOffsets = [121881, 121896, 122479, 126857]; // Preferred offsets for fast matching
      const targetRanges = [
        [121850, 121950],
        [122400, 122550],
        [126800, 126950],
      ];
      const contratoSelect = doc.getElementById(
        "id_contrato"
      ) as HTMLSelectElement;

      if (contratoSelect) {
        contratoSelect.removeAttribute("aria-hidden"); // Previne erro de acessibilidade Select2
        const opts = Array.from(contratoSelect.options).filter(
          (o) => o.value !== ""
        );
        let targetOpt = null;

        // 1. Tenta encontrar usando os preferred offsets conhecidos
        for (const offset of PreferredOffsets) {
          const calculatedId = origId + offset;
          targetOpt = opts.find((o) => o.value === String(calculatedId));
          if (targetOpt) {
            console.log(
              `[Comodato] Contrato correspondente encontrado via offset preferencial +${offset}: ${calculatedId}`
            );
            break;
          }
        }

        // 2. Fallback: Tenta qualquer offset dentro das faixas válidas
        if (!targetOpt) {
          for (const opt of opts) {
            const optVal = Number(opt.value);
            if (isNaN(optVal)) continue;
            const diff = optVal - origId;
            const inRange = targetRanges.some(
              ([min, max]) => diff >= min && diff <= max
            );
            if (inRange) {
              targetOpt = opt;
              console.log(
                `[Comodato] Contrato correspondente encontrado via faixa de offset (diff: +${diff}): ${opt.value}`
              );
              break;
            }
          }
        }

        // Fallback: Se não encontrou por offset exato, mas há apenas 1 contrato disponível para o cliente, seleciona ele!
        if (!targetOpt && opts.length === 1) {
          targetOpt = opts[0];
          console.log(
            `[Comodato] Selecionando o único contrato do cliente na lista: ${targetOpt.value}`
          );
        }

        if (targetOpt) {
          contratoSelect.value = targetOpt.value;
          contratoSelect.dispatchEvent(new Event("change", { bubbles: true }));

          // Sincroniza visual do Select2 se existir
          const container = doc.getElementById("select2-id_contrato-container");
          if (container) {
            container.textContent = targetOpt.text;
            container.title = targetOpt.text;
          }
          toast.success(
            `Contrato selecionado automaticamente: ${targetOpt.text}`
          );
          selectedContractAutomatically = true;
        } else {
          console.warn(
            `[Comodato] Contrato correspondente para origem ${contratoIdOrigem} não encontrado no dropdown.`
          );
          toast.error(
            `BLOQUEIO DE SEGURANÇA: Contrato de origem ${contratoIdOrigem} não foi localizado no destino!`,
            15000
          );
          if (uiSettings) {
            uiSettings.isFullyAutomatic = false;
          }
          return;
        }
      } else {
        toast.error(
          `BLOQUEIO DE SEGURANÇA: Seletor de contrato não encontrado!`,
          15000
        );
        if (uiSettings) {
          uiSettings.isFullyAutomatic = false;
        }
        return;
      }
    }

    // Se for Full Auto, tenta selecionar o contrato e salvar sozinho
    if (uiSettings?.isFullyAutomatic) {
      // Delay maior para garantir que todas as linhas (se houver mais de uma) foram processadas
      setTimeout(() => {
        const contratoSelect = doc.getElementById(
          "id_contrato"
        ) as HTMLSelectElement;
        if (contratoSelect) {
          contratoSelect.removeAttribute("aria-hidden"); // Previne erro de acessibilidade Select2
          const opts = Array.from(contratoSelect.options).filter(
            (o) => o.value !== ""
          );

          if (selectedContractAutomatically || contratoSelect.value) {
            console.log("[Comodato] Contrato já selecionado. Salvando...");
            setTimeout(() => {
              const activeContractId =
                collectedData?.searchContractId ||
                collectedData?.contratoIdOrigem ||
                collectedData?.contratoInfoOrigem?.id;
              saveComodatoForm(activeContractId);
            }, 1000);
          } else if (opts.length === 1) {
            console.log(
              "[Comodato] Apenas 1 contrato encontrado. Selecionando e Salvando..."
            );
            contratoSelect.value = opts[0].value;
            contratoSelect.dispatchEvent(
              new Event("change", { bubbles: true })
            );

            // Sincroniza visual do Select2 se existir
            const container = doc.getElementById(
              "select2-id_contrato-container"
            );
            if (container) {
              container.textContent = opts[0].text;
              container.title = opts[0].text;
            }

            setTimeout(() => {
              const activeContractId =
                collectedData?.searchContractId ||
                collectedData?.contratoIdOrigem ||
                collectedData?.contratoInfoOrigem?.id;
              saveComodatoForm(activeContractId);
            }, 1000);
          } else if (opts.length > 1) {
            toast.info(
              "Selecione o contrato manualmente (múltiplos encontrados)."
            );
          }
        }
      }, 1000);
    }
  }
};

export const fillComodatoForm = (
  selectedOption: string | null,
  collectedData: MigrationData,
  uiSettings: { isFullyAutomatic: boolean } | null
) => {
  // Abordagem puramente DOM para evitar bloqueios de CSP (Content Security Policy)
  // e isolamento de mundos do Chrome Extension. Em vez de injetar script,
  // atualizamos o <select> nativo e forçamos a atualização visual do Select2 manualmente.

  const setSelect2Value = (selectId: string, searchText: string) => {
    const doc = getDocument();
    const select = doc.getElementById(selectId) as HTMLSelectElement;
    if (!select) return false;

    select.removeAttribute("aria-hidden"); // Previne erro de acessibilidade Select2

    const options = Array.from(select.options);
    const targetOption = options.find((o) =>
      o.text.toUpperCase().includes(searchText.toUpperCase())
    );

    if (targetOption) {
      select.value = targetOption.value;
      select.dispatchEvent(new Event("change", { bubbles: true }));

      const container = doc.getElementById(`select2-${selectId}-container`);
      if (container) {
        container.textContent = targetOption.text;
        container.title = targetOption.text;
      }
      return true;
    }
    return false;
  };

  let hasErrors = false;
  const doc = getDocument();

  // Limpar aria-hidden de todos os selects preventivamente
  doc.querySelectorAll('select[aria-hidden="true"]').forEach((el) => {
    el.removeAttribute("aria-hidden");
  });

  const fillItem = (index: number, produtoText: string) => {
    let ok = true;
    if (
      !setSelect2Value(
        `id_comodatoitens_set-${index}-local_estoque`,
        "ESCRITORIO"
      )
    ) {
      toast.error(
        `Local de estoque "ESCRITORIO" não encontrado para o item ${index + 1}.`
      );
      ok = false;
    }
    if (
      !setSelect2Value(`id_comodatoitens_set-${index}-produto`, produtoText)
    ) {
      toast.error(
        `Produto "${produtoText}" não encontrado para o item ${index + 1}.`
      );
      ok = false;
    }
    const qtd = doc.getElementById(
      `id_comodatoitens_set-${index}-quantidade`
    ) as HTMLInputElement;
    if (qtd) {
      qtd.value = "1";
      qtd.dispatchEvent(new Event("input", { bubbles: true }));
      qtd.dispatchEvent(new Event("change", { bubbles: true }));
    } else {
      ok = false;
    }
    if (!ok) hasErrors = true;
    return ok;
  };

  if (selectedOption === "alcl_5") {
    fillItem(0, "ONU NOKIA ORIG.");
  } else if (selectedOption === "alcl_6") {
    fillItem(0, "NOKIA WI-FI 6");
  } else if (selectedOption === "nbel") {
    fillItem(0, "NOKIA IMP");
  } else if (selectedOption === "fiberhome_roteador") {
    fillItem(0, "ONU FIBERHOME");
  } else if (
    selectedOption === "fiberhome_tplink" ||
    selectedOption === "fiberhome_huawei"
  ) {
    fillItem(0, "ONU FIBERHOME");

    let attempts = 0;
    const maxAttempts = 15; // Tenta por até 3 segundos (15 * 200ms)

    const tryClickAddRow = () => {
      const currentDoc = getDocument();
      const addRowBtn = currentDoc.querySelector(
        ".add-row a"
      ) as HTMLAnchorElement;

      if (addRowBtn) {
        addRowBtn.click();

        let rowAttempts = 0;
        const maxRowAttempts = 15; // Tenta por até 3 segundos (15 * 200ms)

        const tryFillSecondRow = () => {
          const checkDoc = getDocument();
          const secondRowSelect = checkDoc.getElementById(
            "id_comodatoitens_set-1-produto"
          );

          if (secondRowSelect) {
            const produtoSecundario =
              selectedOption === "fiberhome_tplink"
                ? "ROTEADOR PREMIUM TP-LINK"
                : "ROTEADOR HUAWEI WIFI WS7001";

            fillItem(1, produtoSecundario);
            finalizeComodatoForm(collectedData, uiSettings, hasErrors);
          } else {
            rowAttempts++;
            if (rowAttempts < maxRowAttempts) {
              console.log(
                `[Comodato] Segunda linha não encontrada no DOM. Tentativa ${rowAttempts}/${maxRowAttempts}. Retentando em 200ms...`
              );
              setTimeout(tryFillSecondRow, 200);
            } else {
              console.error(
                "[Comodato] Timeout aguardando segunda linha de produto ser criada."
              );
              toast.error(
                "Não foi possível preencher o segundo produto (Timeout)."
              );
              finalizeComodatoForm(collectedData, uiSettings, true);
            }
          }
        };

        setTimeout(tryFillSecondRow, 200);
      } else {
        attempts++;
        if (attempts < maxAttempts) {
          console.log(
            `[Comodato] Botão "Adicionar outro(a) Produto" não encontrado. Tentativa ${attempts}/${maxAttempts}. Retentando em 200ms...`
          );
          setTimeout(tryClickAddRow, 200);
        } else {
          console.error(
            '[Comodato] Botão "Adicionar outro(a) Produto" não encontrado após retentativas.'
          );
          toast.error('Botão "Adicionar outro(a) Produto" não encontrado.');
          finalizeComodatoForm(collectedData, uiSettings, true);
        }
      }
    };

    tryClickAddRow();
    return; // Retorna para não executar a finalização síncrona duplicada
  }

  // --- LÓGICA DE FINALIZAÇÃO (PÓS-PREENCHIMENTO SÍNCRONO) ---
  finalizeComodatoForm(collectedData, uiSettings, hasErrors);
};
