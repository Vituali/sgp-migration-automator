import { useState, useEffect, useCallback, useRef } from "react";
import { storage, type UiSettings } from "../../../lib/storage";
import { toast } from "../../../lib/toast";
import { sgp } from "../../../lib/sgp";
import {
  fillComodatoForm,
  saveComodatoForm,
  waitForElement,
  getDocument,
} from "../utils/comodatoDomHelpers";

import {
  getClientIdFromPage,
  getContractIdFromPage,
  getDialogContractId,
} from "../automation/comodatoDomUtils";
import {
  extractSearchTerm,
  searchClienteDestino,
} from "../automation/comodatoSearch";
import { findComodatoByContractOffset } from "../automation/comodatoCheck";

import {
  INITIAL_MIGRATION_DATA,
  type MigrationData,
} from "../../../types/migration";

export const useComodato = (
  dataState: MigrationData | null,
  screen: string,
  updateQueueStatus?: (id: string, status: string) => Promise<void>
) => {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isAutomating, setIsAutomating] = useState(false);
  const [uiSettings, setUiSettings] = useState<UiSettings | null>(null);
  const [collectedData, setCollectedData] = useState<MigrationData | null>(
    dataState
  );
  const [lastActiveKey, setLastActiveKey] = useState("");
  const [suggestedEquipment, setSuggestedEquipment] = useState<{
    id: string;
    label: string;
    serial?: string;
  } | null>(null);
  const [isSearchingSuggestion, setIsSearchingSuggestion] = useState(false);
  const [comodatoCheckStatus, setComodatoCheckStatus] = useState<
    "idle" | "checking" | "launched" | "not_launched"
  >("idle");
  const [hasAttemptedCollect, setHasAttemptedCollect] = useState(false);

  const searchInProgressRef = useRef(false);
  const hasSearchedRef = useRef(false);

  useEffect(() => {
    hasSearchedRef.current = !!collectedData?.hasSearchedSuggestion;
  }, [collectedData]);

  // Sincronizar collectedData quando o dataState do componente pai mudar
  useEffect(() => {
    if (dataState) {
      setCollectedData(dataState);
      if (dataState.suggestedEquipment) {
        setSuggestedEquipment(dataState.suggestedEquipment);
      } else {
        setSuggestedEquipment(null);
      }

      // Registrar ID do contrato na sessionStorage para fallback de conclusão no .53
      const isDestino = window.location.host.includes("53");
      if (isDestino) {
        const contractId =
          dataState.searchContractId || dataState.contratoIdOrigem;
        if (contractId) {
          sessionStorage.setItem(
            "comodato_active_contract_id",
            String(contractId)
          );
        }
      }
    } else {
      setCollectedData(null);
      setSuggestedEquipment(null);
    }
  }, [dataState]);

  const prevClienteIdOrigemRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (collectedData?.clienteIdOrigem !== prevClienteIdOrigemRef.current) {
      prevClienteIdOrigemRef.current = collectedData?.clienteIdOrigem;
      setHasAttemptedCollect(false);
    }
  }, [collectedData?.clienteIdOrigem]);

  // Auto-detecção inteligente de equipamento conforme o Serial e o DOM
  useEffect(() => {
    if (!collectedData) return;

    const serial = (collectedData.serial || "").toUpperCase();
    const activeKey = `${collectedData.contratoIdOrigem || ""}_${serial}`;

    if (activeKey !== lastActiveKey) {
      setLastActiveKey(activeKey);

      let detectedId: string | null = null;
      const docText = (document.body.innerText || "").toUpperCase();

      if (serial.startsWith("ALCL")) {
        // Diferenciação inteligente ALCL 5 vs ALCL 6 (FE = Wi-Fi 6, resto = Wi-Fi 5)
        const isWifi6 =
          serial.startsWith("ALCLFE") ||
          docText.includes("WIFI 6") ||
          docText.includes("WI-FI 6") ||
          docText.includes("1425") ||
          docText.includes("G-1425");
        detectedId = isWifi6 ? "alcl_6" : "alcl_5";
      } else if (serial.startsWith("NBEL")) {
        detectedId = "nbel";
      } else if (serial.startsWith("FHTT")) {
        // Diferenciação inteligente Fiberhome + TP-Link vs Fiberhome + Huawei
        if (docText.includes("TP-LINK") || docText.includes("TPLINK")) {
          detectedId = "fiberhome_tplink";
        } else if (docText.includes("HUAWEI") || docText.includes("WS7001")) {
          detectedId = "fiberhome_huawei";
        } else {
          detectedId = "fiberhome_tplink"; // Padrão homologado comum
        }
      }

      if (detectedId) {
        console.log(
          `[Comodato] Auto-detectado equipamento: ${detectedId} para o serial: ${serial}`
        );
        handleSelectOption(detectedId);
      }
    }
  }, [collectedData, lastActiveKey]);

  // Carregar UI Settings e ouvir mudanças no Storage
  useEffect(() => {
    let isMounted = true;

    // Limpar flag de busca em progresso ao carregar/iniciar a página
    sessionStorage.removeItem("sgp_search_in_progress");

    const loadSettings = async () => {
      const settings = await storage.getUiSettings();
      if (settings && isMounted) {
        setUiSettings(settings);
        if (settings.comodatoOption) {
          setSelectedOption(settings.comodatoOption);
        }
      }
    };

    loadSettings();

    const handleStorageChange = (
      changes: { [key: string]: chrome.storage.StorageChange },
      areaName: string
    ) => {
      if (areaName !== "local" || !isMounted) return;

      if (changes["sgp_ui_settings"]) {
        const nextUi = changes["sgp_ui_settings"].newValue as UiSettings;
        if (nextUi) {
          setUiSettings(nextUi);
          if (nextUi.comodatoOption) setSelectedOption(nextUi.comodatoOption);
        }
      }
    };

    chrome.storage.onChanged.addListener(handleStorageChange);

    return () => {
      isMounted = false;
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, []);

  // Limpar flag de salvamento e de coleta quando dados mudarem ou forem zerados
  useEffect(() => {
    if (!collectedData) {
      sessionStorage.removeItem("comodato_saved_contract_id");
      sessionStorage.removeItem("comodato_active_contract_id");
      setHasAttemptedCollect(false);
    }
  }, [collectedData]);

  // Registrar aba no tabAssignments da fila global quando estiver no .53
  useEffect(() => {
    const isDestino = window.location.host.includes("53");
    if (!isDestino || !collectedData) return;

    const contractId =
      collectedData.searchContractId || collectedData.contratoIdOrigem;
    if (!contractId) return;

    const registerTab = async () => {
      const tabId = await storage.getCurrentTabId();
      if (!tabId) return;
      const globalQ = await storage.getGlobalQueue();
      if (
        globalQ &&
        (!globalQ.tabAssignments ||
          globalQ.tabAssignments[tabId] !== String(contractId))
      ) {
        const newAssignments = {
          ...(globalQ.tabAssignments || {}),
          [tabId]: String(contractId),
        };
        await storage.setGlobalQueue(
          globalQ.queue,
          globalQ.index,
          globalQ.statuses,
          newAssignments,
          globalQ.contractToTaskMap
        );
        console.log(
          `[Comodato] Tab .53 registrada na fila: tabId=${tabId}, contractId=${contractId}`
        );
      }
    };
    registerTab();
  }, [collectedData]);

  const shouldBlockRedirectForCheck = useCallback(() => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem || !collectedData) return false;

    // Se a opção de pular comodato já lançado estiver desativada, não bloqueia
    if (uiSettings?.autoSkipIfComodatoLaunched === false) return false;

    const activeContractId =
      collectedData.contratoIdOrigem || collectedData.searchContractId;
    if (!activeContractId) return false;

    const checkKey = `comodato_already_checked_${activeContractId}`;
    const cachedStatus = sessionStorage.getItem(checkKey);
    if (cachedStatus) {
      // Se já foi checado, bloqueia apenas se a checagem estiver rodando ou encontrou correspondência
      return (
        comodatoCheckStatus === "checking" || comodatoCheckStatus === "launched"
      );
    }

    // Se ainda não checamos e ainda não tentamos coletar os dados do cliente,
    // ou se já temos os dados prontos para a checagem, bloqueamos o redirecionamento.
    const hasData = !!(
      collectedData.documentoCliente || collectedData.loginOriginal
    );

    if (hasData || !hasAttemptedCollect) {
      return true;
    }

    return false;
  }, [
    collectedData,
    uiSettings?.autoSkipIfComodatoLaunched,
    comodatoCheckStatus,
    hasAttemptedCollect,
  ]);

  // Auto-clique na aba Comodato / Venda no .35 com polling para aguardar carregamento dinâmico
  useEffect(() => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem || !collectedData) return;

    // Trava o redirecionamento enquanto a verificação estiver rodando/pendente
    if (shouldBlockRedirectForCheck()) {
      console.log(
        `[Comodato] Redirecionamento para Vendas aguardando verificação de comodato. Status atual: ${comodatoCheckStatus}`
      );
      return;
    }

    if (
      window.location.pathname.includes("/contratos/") ||
      window.location.pathname.includes("/edit/")
    ) {
      const urlClientId = getClientIdFromPage();

      // Evita clicar se ainda não coletamos o ID do cliente da página atual,
      // ou se o ID do cliente na URL for diferente do coletado (evita rodar na página do cliente anterior durante a transição)
      if (
        !collectedData.clienteIdOrigem ||
        collectedData.clienteIdOrigem !== urlClientId
      ) {
        return;
      }

      const activeContractId =
        collectedData.contratoIdOrigem || collectedData.searchContractId;
      if (!activeContractId) return;

      const sessionKey = `comodato_vendas_clicked_${activeContractId}`;
      if (!sessionStorage.getItem(sessionKey)) {
        let attempts = 0;
        console.log(
          "[Comodato] Iniciando polling para auto-entrar na aba Comodato/Venda..."
        );
        const interval = setInterval(() => {
          const btnVendas = document.getElementById("vendasdo");
          attempts++;
          if (btnVendas) {
            clearInterval(interval);
            console.log(
              "[Comodato] Auto-entrando na aba Comodato/Venda (.35)..."
            );
            sessionStorage.setItem(sessionKey, "true");
            btnVendas.click();
            if (urlClientId) {
              window.location.href = `http://201.158.20.35:8000/admin/estoque/cliente/${urlClientId}/vendas/`;
            }
          } else if (attempts > 30) {
            // 30 * 200ms = 6 segundos
            clearInterval(interval);
            console.warn(
              "[Comodato] Aba Vendas (#vendasdo) não encontrada após 6s. Redirecionando direto..."
            );
            if (urlClientId) {
              sessionStorage.setItem(sessionKey, "true");
              window.location.href = `http://201.158.20.35:8000/admin/estoque/cliente/${urlClientId}/vendas/`;
            }
          }
        }, 200);
        return () => clearInterval(interval);
      }
    }
  }, [collectedData, shouldBlockRedirectForCheck, comodatoCheckStatus]);

  // Monitor e escaneamento em tempo real na aba Vendas (.35) para capturar comodatos ativos (HUAWEI/TP-LINK)
  useEffect(() => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem || !collectedData) return;

    if (window.location.pathname.includes("/vendas/")) {
      const serial = (
        collectedData.serial ||
        collectedData.suggestedEquipment?.serial ||
        ""
      ).toUpperCase();

      // Só faz sentido sugerir fiberhome+roteador se a ONU for Fiberhome (FHTT) ou se não temos informação do serial
      const isAlclOrNbel =
        serial.startsWith("ALCL") || serial.startsWith("NBEL");

      if (isAlclOrNbel) return;

      let stopScanning = false;

      const scanTable = async () => {
        if (stopScanning) return;
        const doc = getDocument();
        const comodatoTable = doc.querySelector(
          '.tablelistcomodato, table[id*="comodato"], table[class*="comodato"]'
        );
        if (comodatoTable) {
          const rows = Array.from(comodatoTable.querySelectorAll("tbody tr"));
          for (const row of rows) {
            if (stopScanning) break;
            const rowText = (row.textContent || "").toUpperCase();
            if (rowText.includes("ATIVO")) {
              let detectedRoteador = "";
              let labelRoteador = "";

              if (rowText.includes("HUAWEI") || rowText.includes("WS7001")) {
                detectedRoteador = "fiberhome_huawei";
                labelRoteador = "FIBERHOME + Huawei";
              } else if (
                rowText.includes("TP-LINK") ||
                rowText.includes("TPLINK")
              ) {
                detectedRoteador = "fiberhome_tplink";
                labelRoteador = "FIBERHOME + TP-Link";
              }

              if (
                detectedRoteador &&
                collectedData.suggestedEquipment?.id !== detectedRoteador
              ) {
                const serial = collectedData.suggestedEquipment?.serial || "";
                const suggested = {
                  id: detectedRoteador,
                  label: labelRoteador,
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
                console.log(
                  "[Comodato] Detectado e atualizado roteador ativo direto do DOM da aba Vendas:",
                  labelRoteador
                );
                stopScanning = true;
                break;
              }
            }
          }
        }
      };

      // Roda imediatamente e a cada 1 segundo para acompanhar carregamentos AJAX
      scanTable();
      const interval = setInterval(() => {
        if (stopScanning) {
          clearInterval(interval);
          return;
        }
        scanTable();
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [collectedData]);

  // Auto-coleta avançada no .35 para carregar Login, Nome e Contrato automaticamente
  useEffect(() => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem || !collectedData) return;

    // Se a busca/transição estiver ativa, pula a auto-coleta para não sincronizar lixo
    const isSearchInProgress =
      sessionStorage.getItem("sgp_search_in_progress") === "true";
    if (isSearchInProgress) return;

    if (
      window.location.pathname.includes("/contratos/") ||
      window.location.pathname.includes("/edit/")
    ) {
      const activeContractId =
        collectedData.contratoIdOrigem || collectedData.searchContractId;

      const urlClientId = getClientIdFromPage();

      // Sincroniza instantaneamente o clienteIdOrigem da URL se estiver desatualizado
      if (urlClientId && collectedData.clienteIdOrigem !== urlClientId) {
        const updated: MigrationData = {
          ...collectedData,
          clienteIdOrigem: urlClientId,
        };
        storage.setMigrationData(updated);
        setCollectedData(updated);
        console.log(
          "[Comodato] Sincronizado clienteIdOrigem da URL:",
          urlClientId
        );
        return;
      }

      // Se ainda não temos o loginOriginal ou nomeCliente, puxamos os dados completos do DOM
      const collectAttemptKey = `comodato_collect_attempted_${urlClientId || "global"}`;
      if (
        !collectedData.loginOriginal ||
        !collectedData.nomeCliente ||
        !collectedData.contratoIdOrigem
      ) {
        if (sessionStorage.getItem(collectAttemptKey) || hasAttemptedCollect) {
          // Já tentamos coletar nesta página, pula para evitar loop infinito de requisição
          return;
        }

        sessionStorage.setItem(collectAttemptKey, "true");
        setHasAttemptedCollect(true);
        sgp
          .collectServiceData()
          .then(async (collected) => {
            if (
              collected &&
              (collected.loginOriginal || collected.nomeCliente)
            ) {
              const updated: MigrationData = {
                ...collectedData,
                ...collected,
                contratoIdOrigem:
                  collected.contratoIdOrigem ||
                  activeContractId ||
                  collectedData.contratoIdOrigem,
              };
              await storage.setMigrationData(updated);
              setCollectedData(updated);
            }
          })
          .catch((err) =>
            console.error("Erro na auto-coleta de comodato:", err)
          );
      }
    }
  }, [collectedData, hasAttemptedCollect]);

  const handleFindSuggestion = useCallback(
    async (isManual = false, fallbackContractId?: string) => {
      if (searchInProgressRef.current) return;
      if (hasSearchedRef.current && !isManual) {
        console.log(
          "[Comodato Log] Palpite já foi buscado para este contrato."
        );
        return;
      }
      searchInProgressRef.current = true;
      setIsSearchingSuggestion(true);
      try {
        if (isManual) {
          toast.info("Analisando histórico e contratos silenciosamente...");
        }

        let activeContractId =
          collectedData?.contratoIdOrigem ||
          collectedData?.searchContractId ||
          fallbackContractId;

        // Fallbacks para ID do contrato
        if (!activeContractId) {
          activeContractId = getContractIdFromPage();
        }
        if (!activeContractId) {
          activeContractId = getDialogContractId() || activeContractId;
        }

        if (!activeContractId) {
          if (isManual)
            toast.error("ID do contrato não localizado para busca.");
          console.warn("[Comodato Log] ID do contrato não localizado.");
          return;
        }

        let activeLogin = collectedData?.loginOriginal || "";
        let suggestedEquipmentFound: typeof suggestedEquipment = null;
        console.log(
          "[Comodato Log] Iniciando busca silenciosa de palpite. activeContractId:",
          activeContractId,
          "loginOriginal:",
          activeLogin
        );

        // PASSO 1: Buscar aba Contratos via fetch silencioso
        if (!activeLogin) {
          const tabContratos = document.getElementById(
            "contratosdo"
          ) as HTMLAnchorElement;
          let contratosUrl =
            tabContratos?.getAttribute("href") || tabContratos?.href;

          if (!contratosUrl || contratosUrl.startsWith("#")) {
            const clientId = getClientIdFromPage();
            if (clientId) {
              contratosUrl = `/admin/cliente/${clientId}/contratos/`;
            }
          }

          if (contratosUrl) {
            try {
              console.log(
                "[Comodato Log] Buscando contratos silenciosamente em:",
                contratosUrl
              );
              const response = await fetch(contratosUrl);
              const html = await response.text();
              const doc = new DOMParser().parseFromString(html, "text/html");

              const contratosTab =
                doc.getElementById("contratos") ||
                doc.querySelector("#contratos");
              if (contratosTab) {
                const rows = Array.from(contratosTab.querySelectorAll("tr"));
                console.log(
                  "[Comodato Log] Total de linhas de contratos baixadas silenciosamente:",
                  rows.length
                );

                for (const row of rows) {
                  const rowText = row.innerText || row.textContent || "";
                  const cleanRowText = rowText.replace(/\s+/g, "");
                  // console.log(
                  //   "[Comodato Log] Analisando linha de contrato baixada:",
                  //   rowText.trim()
                  // );
                  if (cleanRowText.includes(activeContractId)) {
                    // console.log(
                    //   "[Comodato Log] Linha do contrato correspondente localizada:",
                    //   rowText.trim()
                    // );

                    const loginMatch = rowText.match(
                      /Login:\s*([a-z0-9_.-]+)/i
                    );
                    if (loginMatch && loginMatch[1]) {
                      activeLogin = loginMatch[1].trim();
                      console.log(
                        "[Comodato Log] Login extraído via Regex:",
                        activeLogin
                      );
                      break;
                    }

                    const links = Array.from(row.querySelectorAll("a"));
                    const serviceLink = links.find(
                      (l) =>
                        l.href.includes("/internet/") ||
                        l.href.includes("/servico/") ||
                        l.href.includes("/servicos/") ||
                        l.href.includes("/conexao/")
                    );

                    if (serviceLink) {
                      activeLogin = serviceLink.innerText.trim() || "";
                      console.log(
                        "[Comodato Log] Login extraído via link de serviço:",
                        activeLogin
                      );
                      if (activeLogin) break;
                    }

                    const cells = Array.from(row.querySelectorAll("td"));
                    for (const cell of cells) {
                      const val = cell.innerText.trim();
                      if (
                        val &&
                        /^[a-z0-9_.-]+$/i.test(val) &&
                        val.length >= 3 &&
                        isNaN(Number(val)) &&
                        ![
                          "ativo",
                          "cancelado",
                          "inativo",
                          "comodato",
                          "pendente",
                          "internet",
                          "fibra",
                        ].includes(val.toLowerCase())
                      ) {
                        activeLogin = val;
                        console.log(
                          "[Comodato Log] Login identificado via fallback de célula:",
                          activeLogin
                        );
                        break;
                      }
                    }
                  }
                }
              }
            } catch (error) {
              console.error(
                "[Comodato Log] Erro ao carregar contratos silenciosamente:",
                error
              );
            }
          }
        }

        if (!activeLogin) {
          if (isManual) toast.error("Login não localizado no contrato.");
          console.warn(
            "[Comodato Log] FIM DA ANÁLISE: Login não pôde ser localizado para o contrato",
            activeContractId
          );

          // Salva a marcação de pesquisado mesmo sem login para evitar loop infinito na falha
          if (!isManual) {
            const currentData = await storage.getMigrationData();
            const updated = {
              ...currentData,
              hasSearchedSuggestion: true,
            } as MigrationData;
            await storage.setMigrationData(updated);
            setCollectedData(updated);
          }
          return;
        }

        // Salva o loginOriginal no storage para persistir na navegação
        if (activeLogin && activeLogin !== collectedData?.loginOriginal) {
          const updated = {
            ...collectedData,
            loginOriginal: activeLogin,
          } as MigrationData;
          await storage.setMigrationData(updated);
          setCollectedData(updated);
          console.log(
            "[Comodato Log] Salvo loginOriginal no storage:",
            activeLogin
          );
        }

        // Se a verificação automática de comodato lançado estiver ativa e ainda não determinou "not_launched",
        // interrompe aqui. Não busca histórico/vendas/palpite ainda para economizar banda/processamento.
        const isCheckEnabled = uiSettings?.autoSkipIfComodatoLaunched !== false;
        if (
          !isManual &&
          isCheckEnabled &&
          comodatoCheckStatus !== "not_launched"
        ) {
          console.log(
            "[Comodato Log] Login obtido. Aguardando verificação de comodato antes de buscar palpite. Status check:",
            comodatoCheckStatus
          );
          searchInProgressRef.current = false;
          return;
        }

        // PASSO 2: Buscar aba Histórico via fetch silencioso
        const tabHistorico = document.getElementById(
          "historicodo"
        ) as HTMLAnchorElement;
        let historicoUrl =
          tabHistorico?.getAttribute("href") || tabHistorico?.href;

        if (!historicoUrl || historicoUrl.startsWith("#")) {
          const clientId = getClientIdFromPage();
          if (clientId) {
            historicoUrl = `/admin/cliente/${clientId}/historico/`;
          }
        }

        const tabVendas = document.getElementById(
          "vendasdo"
        ) as HTMLAnchorElement;
        let vendasUrl = tabVendas?.getAttribute("href") || tabVendas?.href;

        if (!vendasUrl || vendasUrl.startsWith("#")) {
          const clientId = getClientIdFromPage();
          if (clientId) {
            vendasUrl = `/admin/estoque/cliente/${clientId}/vendas/`;
          }
        }

        let found = false;
        if (historicoUrl) {
          try {
            console.log(
              "[Comodato Log] Buscando histórico silenciosamente em:",
              historicoUrl
            );
            const response = await fetch(historicoUrl);
            const html = await response.text();
            const doc = new DOMParser().parseFromString(html, "text/html");

            const historicoTab =
              doc.getElementById("historico") ||
              doc.querySelector("#historico");
            if (historicoTab) {
              const items = Array.from(
                historicoTab.querySelectorAll("tr, li, p")
              );
              console.log(
                "[Comodato Log] Total de itens de histórico baixados silenciosamente:",
                items.length
              );

              for (const item of items) {
                const text = item.textContent || "";
                const activeLoginLower = activeLogin.toLowerCase();
                const baseLoginLower = activeLoginLower.replace(/\d+$/, "");
                const matchesLogin =
                  text.toLowerCase().includes(activeLoginLower) ||
                  (baseLoginLower.length >= 3 &&
                    text.toLowerCase().includes(baseLoginLower));

                if (
                  text.toLowerCase().includes("desvinculad") &&
                  matchesLogin
                ) {
                  let foundSerial = "";

                  // 1. Tenta extrair serial próximo de "desvinculad" usando regex
                  const desvMatch = text.match(
                    /desvinculad[^a-z0-9]*(?:onu[^a-z0-9]*)?((?:ALCL|NBEL|FHTT)\w+)/i
                  );
                  if (desvMatch && desvMatch[1]) {
                    foundSerial = desvMatch[1].toUpperCase();
                  }

                  // 2. Fallback: busca qualquer serial no texto que corresponda ao login
                  if (!foundSerial) {
                    const words = text.split(/[\s,.;:]+/);
                    for (const w of words) {
                      const cleanW = w.toUpperCase();
                      if (
                        cleanW.startsWith("ALCL") ||
                        cleanW.startsWith("NBEL") ||
                        cleanW.startsWith("FHTT")
                      ) {
                        foundSerial = cleanW;
                        break;
                      }
                    }
                  }

                  if (foundSerial) {
                    let suggested: {
                      id: string;
                      label: string;
                      serial: string;
                    } | null = null;
                    if (foundSerial.startsWith("ALCL")) {
                      // FE = Wi-Fi 6, resto = Wi-Fi 5
                      const isWifi6 =
                        foundSerial.startsWith("ALCLFE") ||
                        text.toUpperCase().includes("WIFI 6") ||
                        text.toUpperCase().includes("WI-FI 6") ||
                        text.toUpperCase().includes("1425") ||
                        text.toUpperCase().includes("G-1425");
                      suggested = {
                        id: isWifi6 ? "alcl_6" : "alcl_5",
                        label: isWifi6 ? "ALCL 6" : "ALCL 5",
                        serial: foundSerial,
                      };
                    } else if (foundSerial.startsWith("NBEL")) {
                      suggested = {
                        id: "nbel",
                        label: "NBEL",
                        serial: foundSerial,
                      };
                    } else if (foundSerial.startsWith("FHTT")) {
                      let detectedRoteador = "fiberhome_roteador";
                      let labelRoteador = "FIBERHOME + Roteador Próprio";

                      if (
                        text.toUpperCase().includes("TP-LINK") ||
                        text.toUpperCase().includes("TPLINK")
                      ) {
                        detectedRoteador = "fiberhome_tplink";
                        labelRoteador = "FIBERHOME + TP-Link";
                      } else if (
                        text.toUpperCase().includes("HUAWEI") ||
                        text.toUpperCase().includes("WS7001")
                      ) {
                        detectedRoteador = "fiberhome_huawei";
                        labelRoteador = "FIBERHOME + Huawei";
                      } else if (vendasUrl) {
                        try {
                          let comodatoTable = null;

                          // Se já estivermos na página vendas, podemos escanear o DOM real diretamente
                          if (window.location.pathname.includes("/vendas/")) {
                            const doc = getDocument();
                            comodatoTable = doc.querySelector(
                              '.tablelistcomodato, table[id*="comodato"], table[class*="comodato"]'
                            );
                          }

                          // Caso contrário, ou se a tabela não foi encontrada no DOM atual, faz o fetch silencioso
                          if (!comodatoTable) {
                            console.log(
                              "[Comodato Log] Buscando comodatos ativos silenciosamente em:",
                              vendasUrl
                            );
                            const vResponse = await fetch(vendasUrl);
                            const vHtml = await vResponse.text();
                            const vDoc = new DOMParser().parseFromString(
                              vHtml,
                              "text/html"
                            );
                            comodatoTable = vDoc.querySelector(
                              '.tablelistcomodato, table[id*="comodato"], table[class*="comodato"]'
                            );
                          }

                          if (comodatoTable) {
                            const rows = Array.from(
                              comodatoTable.querySelectorAll("tbody tr")
                            ) as HTMLTableRowElement[];
                            console.log(
                              "[Comodato Log] Total de comodatos ativos localizados para análise:",
                              rows.length
                            );

                            for (const row of rows) {
                              const rowText = (
                                row.textContent || ""
                              ).toUpperCase();
                              if (rowText.includes("ATIVO")) {
                                if (
                                  rowText.includes("HUAWEI") ||
                                  rowText.includes("WS7001")
                                ) {
                                  detectedRoteador = "fiberhome_huawei";
                                  labelRoteador = "FIBERHOME + Huawei";
                                  console.log(
                                    "[Comodato Log] Encontrado comodato ativo de Huawei:",
                                    rowText
                                  );
                                  break;
                                } else if (
                                  rowText.includes("TP-LINK") ||
                                  rowText.includes("TPLINK")
                                ) {
                                  detectedRoteador = "fiberhome_tplink";
                                  labelRoteador = "FIBERHOME + TP-Link";
                                  console.log(
                                    "[Comodato Log] Encontrado comodato ativo de TP-Link:",
                                    rowText
                                  );
                                  break;
                                }
                              }
                            }
                          }
                        } catch (ve) {
                          console.error(
                            "[Comodato Log] Erro ao buscar vendas/comodatos:",
                            ve
                          );
                        }
                      }

                      suggested = {
                        id: detectedRoteador,
                        label: labelRoteador,
                        serial: foundSerial,
                      };
                    }

                    if (suggested) {
                      suggestedEquipmentFound = suggested;
                      setSuggestedEquipment(suggested);
                      found = true;

                      // Salva no storage com o palpite atualizado
                      const currentData = await storage.getMigrationData();
                      const updated = {
                        ...currentData,
                        loginOriginal:
                          activeLogin || currentData?.loginOriginal,
                        suggestedEquipment: suggested,
                      } as MigrationData;
                      await storage.setMigrationData(updated);
                      setCollectedData(updated);
                      console.log(
                        "[Comodato Log] Salvo suggestedEquipment no storage:",
                        suggested
                      );

                      if (isManual) {
                        toast.success(
                          `Palpite encontrado: ${suggested.label} (Serial: ${suggested.serial})`
                        );
                      }
                      break;
                    }
                  }
                }
              }
            }
          } catch (e) {
            console.error(
              "[Comodato Log] Erro ao carregar histórico silenciosamente:",
              e
            );
          }
        }

        if (!found && isManual) {
          toast.error(
            "Nenhuma desvinculação recente de ONU encontrada para este login."
          );
        }

        // Grava no storage que a busca automática já foi realizada para este contrato
        if (!isManual) {
          const currentData = await storage.getMigrationData();
          const updated = {
            ...currentData,
            loginOriginal: activeLogin || currentData?.loginOriginal,
            suggestedEquipment:
              suggestedEquipmentFound ||
              currentData?.suggestedEquipment ||
              null,
            hasSearchedSuggestion: true,
          } as MigrationData;
          await storage.setMigrationData(updated);
          setCollectedData(updated);
          console.log(
            "[Comodato Log] Análise automática finalizada e salva no storage."
          );
        }
      } finally {
        setIsSearchingSuggestion(false);
        searchInProgressRef.current = false;
      }
    },
    [collectedData, uiSettings?.autoSkipIfComodatoLaunched, comodatoCheckStatus]
  );

  // Lógica de sugestão inteligente automática baseada no histórico e contratos (.35)
  useEffect(() => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem || !collectedData) return;

    // Apenas executa se estiver de fato na página do cliente edit/contratos/vendas do .35
    const isClientPage =
      window.location.pathname.includes("/edit/") ||
      window.location.pathname.includes("/contratos/") ||
      window.location.pathname.includes("/vendas/");
    if (!isClientPage) return;

    const urlClientId = getClientIdFromPage();

    // Evita rodar se a página atual pertence a um cliente diferente do cliente ativo no storage (evita loop na transição)
    if (
      urlClientId &&
      collectedData.clienteIdOrigem &&
      urlClientId !== collectedData.clienteIdOrigem
    ) {
      return;
    }

    // Se o autocomplete de busca de cliente estiver ativo ou rodando, posterga a busca de palpite
    const isSearchInProgress =
      sessionStorage.getItem("sgp_search_in_progress") === "true";
    const isSearchInputFocused =
      document.activeElement?.id === "id_clientebusca";
    const hasAutocompleteItems =
      document.querySelector(".ui-menu-item") !== null;
    if (isSearchInProgress || isSearchInputFocused || hasAutocompleteItems) {
      console.log(
        "[Comodato] Busca/Autocomplete ativo ou em progresso. Ignorando busca automática de palpite por enquanto."
      );
      return;
    }

    // Se já foi pesquisado para o contrato atual, não roda de novo (evita loop infinito)
    if (collectedData.hasSearchedSuggestion) return;

    const autoFind = async () => {
      let fallbackId = undefined;
      try {
        const globalQ = await storage.getGlobalQueue();
        if (globalQ && globalQ.queue && globalQ.queue[globalQ.index]) {
          fallbackId = globalQ.queue[globalQ.index];
        }
      } catch (e) {
        console.error("Erro ao ler fila global para palpite:", e);
      }
      handleFindSuggestion(false, fallbackId);
    };

    const timer = setTimeout(autoFind, 1000);
    return () => clearTimeout(timer);
  }, [
    collectedData,
    handleFindSuggestion,
    uiSettings?.autoSkipIfComodatoLaunched,
    comodatoCheckStatus,
  ]);

  const handleFillComodato = useCallback(() => {
    if (collectedData) {
      fillComodatoForm(selectedOption, collectedData, uiSettings);
    }
  }, [selectedOption, collectedData, uiSettings]);

  const handleSaveComodato = useCallback(() => {
    const activeContractId =
      collectedData?.contratoIdOrigem || collectedData?.searchContractId;
    saveComodatoForm(activeContractId);
  }, [collectedData]);

  const handleFinishComodato = useCallback(
    async (statusOverride?: string) => {
      let queueId: string | null = null;
      if (collectedData?.searchContractId) {
        queueId = collectedData.searchContractId;
      } else if (collectedData?.contratoIdOrigem) {
        queueId = collectedData.contratoIdOrigem;
      }

      // Fallback: sessionStorage persiste entre navegações na mesma aba (.53)
      if (!queueId) {
        queueId = sessionStorage.getItem("comodato_active_contract_id");
      }

      // Fallback: comodato_saved_contract_id (setado ao salvar o formulário)
      if (!queueId) {
        queueId = sessionStorage.getItem("comodato_saved_contract_id");
      }

      const tabId = await storage.getCurrentTabId();
      const globalQ = await storage.getGlobalQueue();

      if (!queueId && tabId && globalQ?.tabAssignments?.[tabId]) {
        queueId = globalQ.tabAssignments[tabId];
      }

      const finalStatus = statusOverride || "concluido";

      // Se não houver fila global, atualiza via callback. Se houver, a escrita consolidada abaixo evita race condition
      if (queueId && updateQueueStatus && !globalQ) {
        updateQueueStatus(queueId, finalStatus);
      }

      let nextContractId: string | null = null;

      if (globalQ) {
        const newStatuses = {
          ...(globalQ.statuses || {}),
          [queueId || ""]: finalStatus,
        };

        // Se o contrato atual for o que está no index da fila, avança o index para o próximo pendente/não concluído
        let nextIndex = globalQ.index;
        if (queueId && globalQ.queue[globalQ.index] === queueId) {
          nextIndex = globalQ.index + 1;
          // Encontra o próximo contrato não concluído na fila se houver
          while (
            nextIndex < globalQ.queue.length &&
            (newStatuses[globalQ.queue[nextIndex]] === "concluido" ||
              newStatuses[globalQ.queue[nextIndex]] === "concluido full" ||
              newStatuses[globalQ.queue[nextIndex]] === "já lançado")
          ) {
            nextIndex++;
          }
        }

        await storage.setGlobalQueue(
          globalQ.queue,
          nextIndex,
          newStatuses,
          globalQ.tabAssignments,
          globalQ.contractToTaskMap
        );

        if (nextIndex < globalQ.queue.length) {
          nextContractId = globalQ.queue[nextIndex];
        }

        toast.success(
          `Fila atualizada: Contrato ${queueId || "atual"} processado!`
        );
      } else {
        toast.info("Comodato finalizado.");
      }

      // Limpar sessionStorage
      sessionStorage.removeItem("comodato_saved_contract_id");
      sessionStorage.removeItem("comodato_active_contract_id");
      // Limpar chaves para garantir que na próxima vez que este contrato for carregado, as verificações e cliques rodem novamente
      if (queueId) {
        sessionStorage.removeItem(`comodato_already_checked_${queueId}`);
        sessionStorage.removeItem(`comodato_vendas_clicked_${queueId}`);
      }
      // Limpar também chave de coleta para garantir fresh start
      const clientId = getClientIdFromPage();
      if (clientId) {
        sessionStorage.removeItem(`comodato_collect_attempted_${clientId}`);
      }

      // REGRA IMPORTANTE: NÃO feche a aba se estivermos no SGP .35 (origem)
      const isOrigem = window.location.host.includes("35");
      if (!isOrigem) {
        toast.info("Fechando página em instantes...");
        setTimeout(() => {
          chrome.runtime.sendMessage({ type: "CLOSE_TAB" });
        }, 1000);
        // Limpar dados .35 só depois, já que a aba .53 vai fechar
        await storage.clearMigrationData();
      } else {
        if (nextContractId) {
          // Sinaliza transição ativa para congelar automações na página antiga
          sessionStorage.setItem("sgp_search_in_progress", "true");

          // Salvar searchContractId ANTES de navegar, para que a nova página
          // carregue com ele e a auto-detecção de "já lançado" funcione
          await storage.setMigrationData({
            ...INITIAL_MIGRATION_DATA,
            searchContractId: nextContractId,
            status: "idle" as const,
            timestamp: Date.now(),
          });
          toast.info(
            `Fila avançada! Redirecionando para o próximo contrato: ${nextContractId}...`
          );
          setTimeout(() => {
            sgp.autoSearchContract(nextContractId!);
          }, 1500);
        } else {
          await storage.clearMigrationData();
          toast.info("Fila finalizada! Você pode continuar navegando.");
        }
      }
    },
    [collectedData, updateQueueStatus]
  );

  // Monitor de Automação Full
  useEffect(() => {
    if (
      !uiSettings?.isFullyAutomatic ||
      !uiSettings?.isEnabled ||
      !uiSettings?.isMasterEnabled ||
      isAutomating
    )
      return;

    const runAutomation = async () => {
      // SÓ EXECUTA NO .53
      if (!window.location.host.includes("53")) return;

      // 1. Se estiver na lista de clientes (resultado da busca)
      if (
        screen === "unknown" &&
        window.location.pathname.includes("/admin/cliente/list/")
      ) {
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get("cpf") || urlParams.get("documento")) {
          const links = Array.from(
            document.querySelectorAll('a[href*="/contratos/"]')
          ) as HTMLAnchorElement[];
          if (links.length === 1) {
            console.log("[Comodato] Apenas um cliente encontrado. Entrando...");
            setIsAutomating(true);
            links[0].click();
          }
        }
      }

      // 2. Se estiver na aba de contratos do cliente
      if (
        screen === "unknown" &&
        (window.location.pathname.includes("/contratos/") ||
          window.location.pathname.includes("/edit/"))
      ) {
        const btnVendas = document.getElementById("vendasdo");
        if (btnVendas && !window.location.pathname.includes("/vendas/")) {
          console.log("[Comodato] Entrando na aba Comodato/Venda...");
          setIsAutomating(true);
          btnVendas.click();
        }
      }

      // 3. Se estiver na aba de vendas (/vendas/)
      if (window.location.pathname.includes("/vendas/")) {
        const activeContractId =
          collectedData?.contratoIdOrigem || collectedData?.searchContractId;
        const savedContractId = sessionStorage.getItem(
          "comodato_saved_contract_id"
        );

        if (savedContractId && savedContractId === String(activeContractId)) {
          console.log(
            "[Comodato] Comodato já foi salvo para este contrato. Ignorando auto-clique."
          );
          return;
        }

        const btnCadastrar = document.querySelector(
          "a.button.green.kitinstalacao_choice"
        ) as HTMLElement;
        if (
          btnCadastrar &&
          !(window as unknown as { _kit_choice_clicked?: boolean })
            ._kit_choice_clicked
        ) {
          console.log("[Comodato] Iniciando novo cadastro...");
          (
            window as unknown as { _kit_choice_clicked?: boolean }
          )._kit_choice_clicked = true;
          setIsAutomating(true);
          btnCadastrar.click();
        }
      }

      // 4. Se estiver na tela de ADD Comodato
      if (screen === "comodato_add") {
        const doc = getDocument();
        const form =
          doc.getElementById("comodato_form") || doc.querySelector("form");
        if (form && !form.hasAttribute("data-save-listener")) {
          form.setAttribute("data-save-listener", "true");
          form.addEventListener("submit", () => {
            const activeContractId =
              collectedData?.contratoIdOrigem ||
              collectedData?.searchContractId;
            if (activeContractId) {
              sessionStorage.setItem(
                "comodato_saved_contract_id",
                String(activeContractId)
              );
              console.log(
                `[Comodato] Marcando contrato ${activeContractId} como salvo via submit listener.`
              );
            }
          });
        }

        if (
          (window as unknown as { _comodato_filled?: boolean })._comodato_filled
        )
          return;

        console.log(
          "[Comodato] Tela de cadastro detectada. Monitorando carregamento das opções..."
        );
        setIsAutomating(true);

        const startCheck = Date.now();
        const checkInterval = setInterval(() => {
          const doc = getDocument();

          // Validação de Segurança contra Cliente Errado (Troca de logins duplicados)
          if (collectedData && collectedData.nomeCliente) {
            const docText = (
              doc.body?.innerText ||
              doc.documentElement?.innerText ||
              ""
            ).toUpperCase();
            const expectedName = (collectedData.nomeCliente || "")
              .toUpperCase()
              .trim();

            // Pega as primeiras palavras significativas do nome do cliente para verificação
            const nameParts = expectedName
              .split(/\s+/)
              .filter((p: string) => p.length > 2);
            const firstName = nameParts[0] || "";
            const secondName = nameParts[1] || "";

            // Procura também o container Select2 do cliente para ler o texto selecionado
            const selectCliente = doc.getElementById(
              "id_cliente"
            ) as HTMLSelectElement;
            const select2Cliente = doc.getElementById(
              "select2-id_cliente-container"
            );
            let actualClientText = "";
            if (select2Cliente) {
              actualClientText = (
                select2Cliente.textContent || ""
              ).toUpperCase();
            } else if (
              selectCliente &&
              selectCliente.selectedOptions.length > 0
            ) {
              actualClientText = (
                selectCliente.selectedOptions[0].text || ""
              ).toUpperCase();
            }

            const hasExpectedName =
              docText.includes(expectedName) ||
              (firstName &&
                secondName &&
                docText.includes(firstName) &&
                docText.includes(secondName)) ||
              (actualClientText &&
                firstName &&
                actualClientText.includes(firstName));

            if (
              !hasExpectedName &&
              (docText.includes("ADICIONAR COMODATO") ||
                docText.includes("COMODATO"))
            ) {
              clearInterval(checkInterval);
              (
                window as unknown as { _comodato_filled?: boolean }
              )._comodato_filled = true;
              console.error(
                `[Comodato Segurança] BLOQUEIO DE SEGURANÇA: Nome do cliente "${expectedName}" não foi encontrado na página!`
              );
              toast.error(
                `BLOQUEIO DE SEGURANÇA: Esta página pertence a outro cliente! Esperado: ${expectedName}`,
                15000
              );
              setIsAutomating(false);
              return;
            }
          }

          const selectContrato = doc.getElementById(
            "id_contrato"
          ) as HTMLSelectElement;
          const selectLocal = doc.getElementById(
            "id_comodatoitens_set-0-local_estoque"
          ) as HTMLSelectElement;
          const selectProduto = doc.getElementById(
            "id_comodatoitens_set-0-produto"
          ) as HTMLSelectElement;

          // Prevenir erro de acessibilidade Select2
          if (selectContrato) selectContrato.removeAttribute("aria-hidden");
          if (selectLocal) selectLocal.removeAttribute("aria-hidden");
          if (selectProduto) selectProduto.removeAttribute("aria-hidden");

          const isReady =
            selectContrato &&
            selectLocal &&
            selectProduto &&
            Array.from(selectContrato.options).some((o) => o.value !== "") &&
            Array.from(selectLocal.options).some((o) => o.value !== "") &&
            Array.from(selectProduto.options).some((o) => o.value !== "");

          if (isReady) {
            clearInterval(checkInterval);
            (
              window as unknown as { _comodato_filled?: boolean }
            )._comodato_filled = true;
            console.log(
              `[Comodato] Formulário carregado e opções disponíveis em ${Date.now() - startCheck}ms. Preenchendo...`
            );
            handleFillComodato();
          } else if (Date.now() - startCheck > 10000) {
            // Timeout de segurança após 10 segundos
            clearInterval(checkInterval);
            (
              window as unknown as { _comodato_filled?: boolean }
            )._comodato_filled = true;
            console.warn(
              "[Comodato] Timeout aguardando opções. Tentando preenchimento direto..."
            );
            handleFillComodato();
          }
        }, 50);
      }
    };

    runAutomation();
  }, [
    screen,
    uiSettings,
    isAutomating,
    collectedData,
    handleFillComodato,
    handleFinishComodato,
  ]);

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

    // Sincroniza com dados anteriores do storage (como searchContractId da busca rápida)
    const existingData = await storage.getMigrationData();
    if (existingData?.searchContractId) {
      if (!collected.contratoIdOrigem) {
        collected.contratoIdOrigem = existingData.searchContractId;
      }
    }

    // Se estivermos na aba vendas, o collected.contratoInfoOrigem pode estar incompleto,
    // mas temos login e contratoIdOrigem básicos.
    if (!collected.contratoInfoOrigem && collected.loginOriginal) {
      collected.contratoInfoOrigem = {
        plano: "Vindo da Aba Vendas (.35)",
        login: collected.loginOriginal,
        valor: "---",
        id: collected.contratoIdOrigem || "---",
      };
    }

    // Se o nome não foi coletado ou veio sujo (ex: Inviabilizados), tenta pegar de elementos mais específicos
    if (
      !collected.nomeCliente ||
      collected.nomeCliente.toLowerCase().includes("inviabilizados")
    ) {
      const selectors = [
        ".box-title",
        "h1.page-header",
        "#id_cliente_descr",
        ".nome_cliente b",
      ];
      for (const sel of selectors) {
        const el = document.querySelector(sel) as HTMLElement;
        if (el) {
          let val = el.innerText.trim();
          val = val.split("-").pop()?.trim() || val;
          if (
            val &&
            val.length > 3 &&
            !val.toLowerCase().includes("inviabilizados")
          ) {
            collected.nomeCliente = val;
            break;
          }
        }
      }
    }

    // Salva no storage, mas força status IDLE para o módulo de migração não ativar por engano
    const comodatoData = {
      ...(existingData || {}),
      ...collected,
      status: "idle" as const,
    } as MigrationData;
    await storage.setMigrationData(comodatoData);

    if (!collected.documentoCliente && !collected.loginOriginal) {
      toast.error(
        "Não foi possível identificar o documento ou login do cliente."
      );
      return;
    }

    const search = extractSearchTerm(
      collected.documentoCliente,
      collected.loginOriginal
    );

    if (!search) {
      toast.error(
        "Não foi possível identificar documento ou login para busca."
      );
      return;
    }

    const baseUrlDestino = "http://201.158.20.53:8000";

    const targetClientId = await searchClienteDestino(search, baseUrlDestino, {
      clienteIdOrigem: collected.clienteIdOrigem,
      contratoIdOrigem: collected.contratoIdOrigem,
      nomeCliente: collected.nomeCliente,
      documentoCliente: collected.documentoCliente,
    });

    // Se encontramos o ID do cliente no .53, verificamos comodatos existentes antes de prosseguir
    if (targetClientId) {
      toast.info("Verificando se já existe comodato lançado no .53...");
      const checkResult = await sgp.checkExistingComodatos(
        targetClientId,
        baseUrlDestino
      );
      if (checkResult.success) {
        const existing = checkResult.comodatos || [];
        if (existing.length > 0) {
          const firstExisting = existing[0];
          const matchId = firstExisting.match(/ID:\s*(\d+)/);
          const latestId = matchId ? matchId[1] : null;

          const comodatoListText = existing.join("\n");
          let msg = `Atenção: Já existe(m) comodato(s) lançado(s) para este cliente no .53:\n\n${comodatoListText}\n\n`;

          if (latestId) {
            msg +=
              `Deseja abrir a página do comodato existente (ID: ${latestId}) para conferir/confirmar o lançamento?\n\n` +
              `-> Clique em [OK] para ABRIR o comodato existente e verificar.\n` +
              `-> Clique em [Cancelar] para decidir se quer lançar um novo ou cancelar tudo.`;
          } else {
            msg += `Deseja prosseguir e lançar um novo comodato?`;
          }

          const openExisting = window.confirm(msg);
          if (openExisting && latestId) {
            toast.success(`Abrindo comodato existente ID: ${latestId}...`);
            const urlDestino = `${baseUrlDestino}/admin/djadmin/?extra=estoque/comodato/${latestId}/change&cliente_id=${targetClientId}`;
            chrome.runtime.sendMessage({
              type: "OPEN_TAB",
              url: urlDestino,
              active: true,
              data: comodatoData,
            });
            return;
          } else {
            const launchNew = window.confirm(
              "Deseja criar e lançar um NOVO comodato mesmo assim?"
            );
            if (!launchNew) {
              toast.info("Lançamento de comodato cancelado pelo usuário.");
              if (uiSettings?.autoSkipCompletedComodato !== false) {
                await handleFinishComodato();
              }
              return;
            }
          }
        }
      } else {
        const errorMsg = checkResult.error || "Erro desconhecido";
        console.warn(
          `[Comodato] Falha ao verificar comodatos existentes: ${errorMsg}`
        );
      }

      // Prossiga para abrir o formulário de cadastro normal
      toast.success(`Redirecionando via ID do cliente ${targetClientId}`);
      const urlDestino = `${baseUrlDestino}/admin/djadmin/?extra=estoque/comodato/add&cliente_id=${targetClientId}`;
      chrome.runtime.sendMessage({
        type: "OPEN_TAB",
        url: urlDestino,
        active: true,
        data: comodatoData,
      });
      return;
    }

    // Se tudo falhar, abre a busca direta no list do .53
    toast.info("Abrindo busca direta no .53...");
    const urlFallback = `${baseUrlDestino}/admin/cliente/list/?cpf=${search}&botao_consulta=Consultar`;
    chrome.runtime.sendMessage({
      type: "OPEN_TAB",
      url: urlFallback,
      active: true,
      data: comodatoData,
    });
  };

  const handleLancamentoSaida = async () => {
    const tabVendas = document.getElementById("vendasdo") as HTMLAnchorElement;
    if (!tabVendas) {
      toast.error(
        'Aba "Comodato / Venda" não encontrada. Entre em um contrato.'
      );
      return;
    }
    tabVendas.click();

    // Salvar que o botão 3 foi clicado no storage desta aba
    const current = await storage.getMigrationData();
    if (current) {
      const updated: MigrationData = { ...current, isSaidaClicked: true };
      await storage.setMigrationData(updated);
      setCollectedData(updated);
    }

    try {
      const lancarSaidaLink = (await waitForElement(
        'a[href*="/lancamento/estoque/"]',
        5000
      )) as HTMLAnchorElement;
      if (lancarSaidaLink && lancarSaidaLink.href) {
        toast.success("Redirecionando para Lançar Saída...");
        window.location.href = lancarSaidaLink.href;
      } else {
        toast.error("Link de Lançar Saída não encontrado.");
      }
    } catch {
      toast.error("Nenhum comodato aguardando saída encontrado.");
    }
  };

  // Verificação automática ao entrar no contrato (.35) se já foi lançado no .53
  useEffect(() => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem || !collectedData) return;

    // Se a busca/transição estiver ativa, pula a verificação automática
    const isSearchInProgress =
      sessionStorage.getItem("sgp_search_in_progress") === "true";
    if (isSearchInProgress) return;

    // Apenas executa se estiver de fato na página do cliente edit/contratos/vendas do .35
    const isClientPage =
      window.location.pathname.includes("/edit/") ||
      window.location.pathname.includes("/contratos/") ||
      window.location.pathname.includes("/vendas/");
    if (!isClientPage) return;

    const activeContractId =
      collectedData.contratoIdOrigem || collectedData.searchContractId;
    if (!activeContractId) return;

    const urlClientId = getClientIdFromPage();
    // Evita rodar se a página atual pertence a um cliente diferente do cliente ativo no storage (evita loop na transição)
    if (
      urlClientId &&
      collectedData.clienteIdOrigem &&
      urlClientId !== collectedData.clienteIdOrigem
    ) {
      return;
    }

    const checkKey = `comodato_already_checked_${activeContractId}`;

    const checkExisting = async () => {
      const cachedStatus = sessionStorage.getItem(checkKey);

      if (cachedStatus) {
        if (cachedStatus === "launched") {
          setComodatoCheckStatus("launched");
          console.log(
            `[Comodato] Detectado via cache que já possui comodato lançado no .53. Pulando...`
          );
          setTimeout(() => {
            handleFinishComodato("já lançado");
          }, 1000);
          return;
        } else if (cachedStatus === "not_launched") {
          setComodatoCheckStatus("not_launched");
          return;
        } else if (cachedStatus === "checking") {
          // Já está checando no momento, evita re-disparar paralelamente
          return;
        }
      }

      // Precisamos de documento ou login para fazer a busca
      if (!collectedData.documentoCliente && !collectedData.loginOriginal)
        return;

      setComodatoCheckStatus("checking");
      // Marcar como checado com status provisório
      sessionStorage.setItem(checkKey, "checking");

      console.log(
        `[Comodato] Verificando automaticamente se já foi lançado para o contrato ${activeContractId}...`
      );

      const search = extractSearchTerm(
        collectedData.documentoCliente,
        collectedData.loginOriginal
      );

      if (!search) {
        setComodatoCheckStatus("not_launched");
        sessionStorage.setItem(checkKey, "not_launched");
        return;
      }

      const baseUrlDestino = "http://201.158.20.53:8000";
      const origContractId = Number(activeContractId);

      const targetClientId = await searchClienteDestino(
        search,
        baseUrlDestino,
        {
          clienteIdOrigem: collectedData.clienteIdOrigem,
          contratoIdOrigem: activeContractId,
          nomeCliente: collectedData.nomeCliente,
          documentoCliente: collectedData.documentoCliente,
        }
      );

      if (!targetClientId) {
        setComodatoCheckStatus("not_launched");
        sessionStorage.setItem(checkKey, "not_launched");
        return;
      }

      try {
        const checkResult = await sgp.checkExistingComodatos(
          targetClientId,
          baseUrlDestino
        );
        if (
          checkResult.success &&
          checkResult.comodatosRaw &&
          checkResult.comodatosRaw.length > 0
        ) {
          const hasMatch = findComodatoByContractOffset(
            checkResult.comodatosRaw,
            origContractId,
            collectedData.nomeCliente || "desconhecido"
          );

          // Se encontramos um comodato correspondente lançado no .53
          if (hasMatch) {
            setComodatoCheckStatus("launched");
            sessionStorage.setItem(checkKey, "launched");
            console.log(
              `[Comodato] Contrato ${activeContractId} já possui comodato lançado no .53. Pulando automaticamente!`
            );
            toast.warning(
              `Contrato ${activeContractId} já possui comodato lançado no .53! Pulando...`,
              4000
            );

            // Aguarda 1.5s para o usuário ver a notificação e pula com status "já lançado"
            setTimeout(() => {
              handleFinishComodato("já lançado");
            }, 1500);
            return;
          }
        }
        setComodatoCheckStatus("not_launched");
        sessionStorage.setItem(checkKey, "not_launched");
      } catch (e) {
        console.error(
          "[Comodato AutoCheck] Erro ao verificar comodatos existentes:",
          e
        );
        setComodatoCheckStatus("not_launched");
        sessionStorage.setItem(checkKey, "not_launched");
      }
    };

    checkExisting();

    const handleWindowFocus = () => {
      // Quando a aba ganha foco de volta, se não estiver verificado como "launched",
      // limpa a checagem anterior para re-verificar e capturar o lançamento feito no outro tab.
      const currentCached = sessionStorage.getItem(checkKey);
      if (currentCached !== "launched" && currentCached !== "checking") {
        console.log(
          `[Comodato] Aba do .35 ganhou foco. Re-verificando comodato para contrato ${activeContractId}...`
        );
        sessionStorage.removeItem(checkKey);
        checkExisting();
      }
    };

    window.addEventListener("focus", handleWindowFocus);
    return () => {
      window.removeEventListener("focus", handleWindowFocus);
    };
  }, [
    collectedData,
    uiSettings?.autoSkipIfComodatoLaunched,
    handleFinishComodato,
  ]);

  return {
    selectedOption,
    isAutomating,
    uiSettings,
    collectedData,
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
