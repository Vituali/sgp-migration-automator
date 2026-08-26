import { useCallback, useEffect, useRef, useState } from "react";
import { DESTINO, ORIGEM } from "../../../lib/constants";
import { registerTabForQueueId, updateQueueStatusAndAdvance } from "../../../lib/queueUtils";
import { sgp } from "../../../lib/sgp";
import { storage } from "../../../lib/storage";
import { toast } from "../../../lib/toast";
import type { BackgroundRequest, BackgroundResponse } from "../../../types/messages";
import { INITIAL_MIGRATION_DATA, type MigrationData } from "../../../types/migration";
import { clearComodatoSessionKeys, extractDateFromText, getClientIdFromPage, pickBestCandidate } from "../automation/comodatoDomUtils";
import { extractSearchTerm, searchClienteDestino } from "../automation/comodatoSearch";
import { fillComodatoForm, getDocument, saveComodatoForm, waitForElement } from "../utils/comodatoDomHelpers";
import { useComodatoAutoCheck } from "./useComodatoAutoCheck";
import { useComodatoAutomation } from "./useComodatoAutomation";
import { useComodatoFindSuggestion } from "./useComodatoFindSuggestion";
import { useComodatoSettings } from "./useComodatoSettings";

export const useComodato = (dataState: MigrationData | null, screen: string, updateQueueStatus?: (id: string, status: string) => Promise<void>) => {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [collectedData, setCollectedData] = useState<MigrationData | null>(dataState);
  const [lastActiveKey, setLastActiveKey] = useState("");

  const { uiSettings } = useComodatoSettings(setSelectedOption);

  const { suggestedEquipment, setSuggestedEquipment, isSearchingSuggestion, handleFindSuggestion } = useComodatoFindSuggestion(collectedData, setCollectedData);

  const resolveQueueId = useCallback(async (): Promise<string | null> => {
    if (collectedData?.searchContractId) {
      return collectedData.searchContractId;
    }
    if (collectedData?.contratoIdOrigem) {
      return collectedData.contratoIdOrigem;
    }

    let queueId = sessionStorage.getItem("comodato_active_contract_id");
    if (queueId) return queueId;

    queueId = sessionStorage.getItem("comodato_saved_contract_id");
    if (queueId) return queueId;

    const tabId = await storage.getCurrentTabId();
    const globalQ = await storage.getGlobalQueue();
    if (tabId && globalQ?.tabAssignments?.[tabId]) {
      return String(globalQ.tabAssignments[tabId]);
    }

    // Último recurso: fila existente — usa o contrato apontado pelo index.
    // Evita "finalizar" com queueId nulo, limpar os dados e travar a
    // aba na tela inicial sem avançar a fila.
    if (globalQ?.queue?.length && globalQ.index >= 0 && globalQ.index < globalQ.queue.length) {
      const fallbackId = String(globalQ.queue[globalQ.index]);
      console.warn(`[resolveQueueId] Nenhum ID identificado; usando contrato do index da fila: ${fallbackId}`);
      return fallbackId;
    }

    console.log("[resolveQueueId] Nenhum ID encontrado. collectedData:", collectedData?.searchContractId, "session:", sessionStorage.getItem("comodato_active_contract_id"));
    return null;
  }, [collectedData]);

  const handleFinishComodato = useCallback(
    async (statusOverride?: string) => {
      const queueId = await resolveQueueId();
      console.log("[handleFinishComodato] queueId:", queueId, "statusOverride:", statusOverride, "host:", window.location.host);

      const globalQ = await storage.getGlobalQueue();

      const existingStatus = globalQ?.statuses?.[queueId || ""];
      const isAlreadyFinal = existingStatus === "concluido" || existingStatus === "concluido full";
      const finalStatus = isAlreadyFinal ? existingStatus : statusOverride || "concluido";

      if (queueId && updateQueueStatus) {
        updateQueueStatus(queueId, finalStatus);
      }

      let nextContractId: string | null = null;

      if (globalQ && queueId) {
        nextContractId = await updateQueueStatusAndAdvance(queueId, finalStatus);
        if (!isAlreadyFinal) {
          toast.success(`Fila atualizada: Contrato ${queueId} processado!`);
        }
      } else {
        toast.info("Comodato finalizado.");
      }

      clearComodatoSessionKeys(queueId);
      const clientId = getClientIdFromPage();
      if (clientId) {
        sessionStorage.removeItem(`comodato_collect_attempted_${clientId}`);
      }

      const isOrigem = window.location.host.includes("35");
      if (!isOrigem) {
        if (nextContractId) {
          if (queueId) await storage.removeBackup(queueId);
          await storage.setMigrationData({
            ...INITIAL_MIGRATION_DATA,
            searchContractId: nextContractId,
            status: "idle" as const,
            timestamp: Date.now(),
          });
          chrome.runtime.sendMessage<BackgroundRequest, BackgroundResponse>({
            type: "CLOSE_TAB",
            nextContractId,
          });
        } else {
          if (queueId) await storage.removeBackup(queueId);
          await storage.clearMigrationData();
          toast.info("Fila finalizada! Fechando página...");
          setTimeout(() => {
            chrome.runtime.sendMessage<BackgroundRequest, BackgroundResponse>({
              type: "CLOSE_TAB",
            });
          }, 1000);
        }
      } else {
        if (nextContractId) {
          sessionStorage.setItem("sgp_search_in_progress", "true");
          await storage.setMigrationData({
            ...INITIAL_MIGRATION_DATA,
            searchContractId: nextContractId,
            status: "idle" as const,
            timestamp: Date.now(),
          });
          toast.info(`Fila avançada! Redirecionando para o próximo contrato: ${nextContractId}...`);
          setTimeout(() => {
            if (nextContractId) sgp.autoSearchContract(nextContractId);
          }, 1500);
        } else {
          if (queueId) await storage.removeBackup(queueId);
          await storage.clearMigrationData();
          toast.info("Fila finalizada! Você pode continuar navegando.");
        }
      }
    },
    [resolveQueueId, updateQueueStatus]
  );

  const { comodatoCheckStatus, shouldBlockRedirectForCheck } = useComodatoAutoCheck(collectedData, uiSettings, handleFinishComodato);

  const handleFillComodato = useCallback(() => {
    if (collectedData) {
      fillComodatoForm(selectedOption, collectedData, uiSettings);
    }
  }, [selectedOption, collectedData, uiSettings]);

  const { isAutomating } = useComodatoAutomation(collectedData, uiSettings, screen, handleFillComodato);

  // Data sync from props
  useEffect(() => {
    if (dataState) {
      setCollectedData(dataState);
      if (dataState.suggestedEquipment) {
        setSuggestedEquipment(dataState.suggestedEquipment);
      } else {
        setSuggestedEquipment(null);
      }

      const isDestino = window.location.host.includes("53");
      if (isDestino) {
        const contractId = dataState.searchContractId || dataState.contratoIdOrigem;
        if (contractId) {
          sessionStorage.setItem("comodato_active_contract_id", String(contractId));
        }
      }
    } else {
      setCollectedData(null);
      setSuggestedEquipment(null);
    }
  }, [dataState, setSuggestedEquipment]);

  // Auto-detect equipment from serial
  useEffect(() => {
    if (!collectedData) return;

    const serial = (collectedData.serial || "").toUpperCase();
    const activeKey = `${collectedData.contratoIdOrigem || ""}_${serial}`;

    if (activeKey !== lastActiveKey) {
      setLastActiveKey(activeKey);

      let detectedId: string | null = null;
      const docText = (document.body.innerText || "").toUpperCase();

      if (serial.startsWith("ALCL")) {
        const isWifi6 = serial.startsWith("ALCLFE") || docText.includes("WIFI 6") || docText.includes("WI-FI 6") || docText.includes("1425") || docText.includes("G-1425");
        detectedId = isWifi6 ? "alcl_6" : "alcl_5";
      } else if (serial.startsWith("NBEL")) {
        detectedId = "nbel";
      } else if (serial.startsWith("FHTT")) {
        if (docText.includes("TP-LINK") || docText.includes("TPLINK")) {
          detectedId = "fiberhome_tplink";
        } else if (docText.includes("HUAWEI") || docText.includes("WS7001")) {
          detectedId = "fiberhome_huawei";
        } else {
          detectedId = "fiberhome_tplink";
        }
      }

      if (detectedId) {
        setSelectedOption(detectedId);
        storage.setUiSettings({ comodatoOption: detectedId });
      }
    }
  }, [collectedData, lastActiveKey]);

  // Vendas tab auto-navigation
  useEffect(() => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem || !collectedData) return;

    if (shouldBlockRedirectForCheck()) {
      return;
    }

    const isServicePage = window.location.pathname.includes("/admin/servicos/internet/");
    const isClientOrContractPage = window.location.pathname.includes("/contratos/") || window.location.pathname.includes("/edit/") || window.location.pathname.includes("/cliente/");

    if (isServicePage || isClientOrContractPage) {
      // Apenas o contrato coletado da página é confiável aqui. O
      // searchContractId pode apontar para o PRÓXIMO cliente da fila
      // durante a transição (estado idle), e navegar nesta janela
      // roubaria a navegação do autoSearchContract, travando a aba na
      // tela de vendas do cliente anterior.
      const activeContractId = collectedData.contratoIdOrigem;
      if (!activeContractId) return;

      // Página atual pertence a outro cliente (transição de fila ou
      // navegação manual): não auto-navegar.
      const urlClientId = getClientIdFromPage();
      if (urlClientId && collectedData.clienteIdOrigem && urlClientId !== collectedData.clienteIdOrigem) {
        return;
      }

      const sessionKey = `comodato_vendas_clicked_${activeContractId}`;
      if (!sessionStorage.getItem(sessionKey)) {
        let attempts = 0;
        const interval = setInterval(() => {
          const btnVendas = document.getElementById("vendasdo");
          attempts++;

          let clientId = collectedData.clienteIdOrigem || urlClientId;
          if (!clientId) {
            const clientLink = document.querySelector('a[href*="/cliente/"]') as HTMLAnchorElement;
            const match = clientLink?.href?.match(/\/cliente\/(\d+)/);
            if (match?.[1]) clientId = match[1];
          }

          if (btnVendas) {
            clearInterval(interval);
            sessionStorage.setItem(sessionKey, "true");
            btnVendas.click();
            if (clientId) {
              window.location.href = `${ORIGEM}/admin/estoque/cliente/${clientId}/vendas/`;
            }
          } else if (attempts > 15) {
            clearInterval(interval);
            if (clientId) {
              sessionStorage.setItem(sessionKey, "true");
              window.location.href = `${ORIGEM}/admin/estoque/cliente/${clientId}/vendas/`;
            }
          }
        }, 200);
        return () => clearInterval(interval);
      }
    }
  }, [collectedData, shouldBlockRedirectForCheck]);

  // Vendas table scanner (auto-detect fiberhome router)
  // Não sobrescreve um palpite do histórico que já tem serial (evita
  // ping-pong/flicker entre TP-Link e Huawei). Com múltiplas linhas ATIVAS
  // (2 contratos ou combo misto), desempata pela data mais recente; sem
  // data, usa a primeira linha da leitura.
  useEffect(() => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem || !collectedData) return;

    if (!window.location.pathname.includes("/vendas/")) return;

    const serial = (collectedData.serial || collectedData.suggestedEquipment?.serial || "").toUpperCase();

    const isAlclOrNbel = serial.startsWith("ALCL") || serial.startsWith("NBEL");
    if (isAlclOrNbel) return;

    // Palpite definido pelo histórico (com serial) é a fonte canônica
    if (collectedData.suggestedEquipment?.serial) return;

    let stopScanning = false;

    const scanTable = async () => {
      if (stopScanning) return;
      const doc = getDocument();
      const comodatoTable = doc.querySelector('.tablelistcomodato, table[id*="comodato"], table[class*="comodato"]');
      if (!comodatoTable) return;

      const rows = Array.from(comodatoTable.querySelectorAll("tbody tr"));
      const candidates: {
        id: string;
        label: string;
        date: number | null;
      }[] = [];

      for (const row of rows) {
        if (stopScanning) break;
        const rowText = (row.textContent || "").toUpperCase();
        if (!rowText.includes("ATIVO")) continue;

        if (rowText.includes("HUAWEI") || rowText.includes("WS7001")) {
          candidates.push({
            id: "fiberhome_huawei",
            label: "FIBERHOME + Huawei",
            date: extractDateFromText(rowText),
          });
        } else if (rowText.includes("TP-LINK") || rowText.includes("TPLINK")) {
          candidates.push({
            id: "fiberhome_tplink",
            label: "FIBERHOME + TP-Link",
            date: extractDateFromText(rowText),
          });
        }
      }

      if (candidates.length === 0) return;

      const best = pickBestCandidate(candidates);

      if (collectedData.suggestedEquipment?.id !== best.id) {
        const suggested = {
          id: best.id,
          label: best.label,
          serial,
        };

        const currentData = await storage.getMigrationData();
        const updated = {
          ...currentData,
          suggestedEquipment: suggested,
        } as MigrationData;
        await storage.setMigrationData(updated);
        setCollectedData(updated);
        setSuggestedEquipment(suggested);
        stopScanning = true;
      }
    };

    scanTable();
    const interval = setInterval(() => {
      if (stopScanning) {
        clearInterval(interval);
        return;
      }
      scanTable();
    }, 1000);
    return () => clearInterval(interval);
  }, [collectedData, setSuggestedEquipment]);

  // Auto-collect service data on .35
  const lastCollectedUrlRef = useRef<string>("");

  useEffect(() => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem) return;

    const hasActiveContract = !!(collectedData?.searchContractId || collectedData?.contratoIdOrigem);
    if (!hasActiveContract) return;

    const isSearchInProgress = sessionStorage.getItem("sgp_search_in_progress") === "true";
    if (isSearchInProgress) return;

    const isServicePage = window.location.pathname.includes("/admin/servicos/internet/");
    const isClientOrContractPage = window.location.pathname.includes("/contratos/") || window.location.pathname.includes("/edit/") || window.location.pathname.includes("/cliente/");

    if (isServicePage || isClientOrContractPage) {
      const currentUrl = window.location.href;
      const isMissingData = !collectedData?.nomeCliente || !collectedData?.contratoIdOrigem;

      if (lastCollectedUrlRef.current === currentUrl && !isMissingData) return;

      lastCollectedUrlRef.current = currentUrl;

      sgp
        .collectServiceData()
        .then(async (collected) => {
          if (collected && (collected.loginOriginal || collected.nomeCliente || collected.contratoIdOrigem)) {
            const isNewClient = collected.nomeCliente && collectedData?.nomeCliente && collected.nomeCliente.trim().toLowerCase() !== collectedData.nomeCliente.trim().toLowerCase();

            const targetContractId = collectedData?.searchContractId || collected.contratoIdOrigem || "";

            const newNome = collected.nomeCliente || collectedData?.nomeCliente || "";

            console.log(`[useComodato] Coletados dados da página: ${newNome} (Contrato: ${targetContractId})`);

            const baseState = isNewClient ? INITIAL_MIGRATION_DATA : collectedData || INITIAL_MIGRATION_DATA;

            const updated: MigrationData = {
              ...baseState,
              ...collected,
              contratoIdOrigem: targetContractId,
              searchContractId: targetContractId,
              nomeCliente: newNome,
            };

            await storage.setMigrationData(updated);
            setCollectedData(updated);
          }
        })
        .catch((err) => console.error("Erro na auto-coleta de comodato:", err));
    }
  }, [collectedData]);

  // Register tab for queue on .53
  useEffect(() => {
    const isDestino = window.location.host.includes("53");
    if (!isDestino || !collectedData) return;

    const contractId = collectedData.searchContractId || collectedData.contratoIdOrigem;
    if (!contractId) return;

    registerTabForQueueId(String(contractId), "Comodato");
  }, [collectedData]);

  const handleSelectOption = async (id: string) => {
    setSelectedOption(id);
    await storage.setUiSettings({ comodatoOption: id });
  };

  const handleStartComodato = async () => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem) {
      toast.error("Este botão deve ser usado no SGP .35");
      return;
    }

    toast.info("Coletando dados do cliente...");
    const collected = await sgp.collectServiceData();

    const existingData = await storage.getMigrationData();
    if (existingData?.searchContractId) {
      if (!collected.contratoIdOrigem) {
        collected.contratoIdOrigem = existingData.searchContractId;
      }
    }

    if (!collected.contratoInfoOrigem && collected.loginOriginal) {
      collected.contratoInfoOrigem = {
        plano: "Vindo da Aba Vendas (.35)",
        login: collected.loginOriginal,
        valor: "---",
        id: collected.contratoIdOrigem || "---",
      };
    }

    if (!collected.nomeCliente || collected.nomeCliente.toLowerCase().includes("inviabilizados")) {
      const selectors = [".box-title", "h1.page-header", "#id_cliente_descr", ".nome_cliente b"];
      for (const sel of selectors) {
        const el = document.querySelector(sel) as HTMLElement;
        if (el) {
          let val = el.innerText.trim();
          val = val.split("-").pop()?.trim() || val;
          if (val && val.length > 3 && !val.toLowerCase().includes("inviabilizados")) {
            collected.nomeCliente = val;
            break;
          }
        }
      }
    }

    const comodatoData = {
      ...(existingData || {}),
      ...collected,
      status: "idle" as const,
    } as MigrationData;
    await storage.setMigrationData(comodatoData);

    if (!collected.documentoCliente && !collected.loginOriginal) {
      toast.error("Não foi possível identificar o documento ou login do cliente.");
      return;
    }

    const search = extractSearchTerm(collected.documentoCliente, collected.loginOriginal);

    if (!search) {
      toast.error("Não foi possível identificar documento ou login para busca.");
      return;
    }

    const baseUrlDestino = DESTINO;

    const targetClientId = await searchClienteDestino(search, baseUrlDestino, {
      clienteIdOrigem: collected.clienteIdOrigem,
      contratoIdOrigem: collected.contratoIdOrigem,
      nomeCliente: collected.nomeCliente,
      documentoCliente: collected.documentoCliente,
    });

    if (targetClientId) {
      toast.success(`Redirecionando via ID do cliente ${targetClientId}`);
      const urlDestino = `${baseUrlDestino}/admin/djadmin/?extra=estoque/comodato/add&cliente_id=${targetClientId}`;
      // Limpa o cache do auto-check para que a re-verificação periódica
      // consiga detectar o comodato assim que for ativado no .53
      const activeContractId = comodatoData.contratoIdOrigem || comodatoData.searchContractId;
      if (activeContractId) {
        sessionStorage.removeItem(`comodato_already_checked_${activeContractId}`);
      }
      chrome.runtime.sendMessage<BackgroundRequest, BackgroundResponse>({
        type: "OPEN_TAB",
        url: urlDestino,
        active: true,
        data: comodatoData,
      });
      return;
    }

    toast.info("Abrindo busca direta no .53...");
    const urlFallback = `${baseUrlDestino}/admin/cliente/list/?cpf=${search}&botao_consulta=Consultar`;
    chrome.runtime.sendMessage<BackgroundRequest, BackgroundResponse>({
      type: "OPEN_TAB",
      url: urlFallback,
      active: true,
      data: comodatoData,
    });
  };

  const handleLancamentoSaida = async () => {
    const tabVendas = document.getElementById("vendasdo") as HTMLAnchorElement;
    if (!tabVendas) {
      toast.error('Aba "Comodato / Venda" não encontrada. Entre em um contrato.');
      return;
    }
    tabVendas.click();

    const current = await storage.getMigrationData();
    if (current) {
      const updated: MigrationData = { ...current, isSaidaClicked: true };
      await storage.setMigrationData(updated);
      setCollectedData(updated);
    }

    try {
      const lancarSaidaLink = (await waitForElement('a[href*="/lancamento/estoque/"]', 5000)) as HTMLAnchorElement;
      if (lancarSaidaLink?.href) {
        toast.success("Redirecionando para Lançar Saída...");
        window.location.href = lancarSaidaLink.href;
      } else {
        toast.error("Link de Lançar Saída não encontrado.");
      }
    } catch {
      toast.error("Nenhum comodato aguardando saída encontrado.");
    }
  };

  const handleSaveComodato = useCallback(() => {
    const activeContractId = collectedData?.contratoIdOrigem || collectedData?.searchContractId;
    saveComodatoForm(activeContractId);
  }, [collectedData]);

  return {
    selectedOption,
    isAutomating,
    uiSettings,
    collectedData,
    comodatoCheckStatus,
    handleSelectOption,
    handleStartComodato,
    handleLancamentoSaida,
    handleFillComodato,
    handleSaveComodato,
    handleFinishComodato,
    suggestedEquipment,
    handleFindSuggestion,
    isSearchingSuggestion,
  };
};
