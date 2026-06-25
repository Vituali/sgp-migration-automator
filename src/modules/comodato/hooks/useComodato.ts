import { useState, useEffect, useCallback, useRef } from "react";
import { storage, type UiSettings } from "../../../lib/storage";
import { toast } from "../../../lib/toast";
import type {
  BackgroundRequest,
  BackgroundResponse,
} from "../../../types/messages";
import { sgp } from "../../../lib/sgp";
import { setFlag, getFlag } from "../../../lib/sessionFlags";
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
  registerTabForQueueId,
  updateQueueStatusAndAdvance,
} from "../../../lib/queueUtils";
import { ORIGEM, DESTINO } from "../../../lib/constants";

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

  useEffect(() => {
    let isMounted = true;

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

  useEffect(() => {
    if (!collectedData) {
      sessionStorage.removeItem("comodato_saved_contract_id");
      sessionStorage.removeItem("comodato_active_contract_id");
      setHasAttemptedCollect(false);
    }
  }, [collectedData]);

  useEffect(() => {
    const isDestino = window.location.host.includes("53");
    if (!isDestino || !collectedData) return;

    const contractId =
      collectedData.searchContractId || collectedData.contratoIdOrigem;
    if (!contractId) return;

    registerTabForQueueId(String(contractId), "Comodato");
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

  useEffect(() => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem || !collectedData) return;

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
              window.location.href = `${ORIGEM}/admin/estoque/cliente/${urlClientId}/vendas/`;
            }
          } else if (attempts > 30) {
            clearInterval(interval);
            console.warn(
              "[Comodato] Aba Vendas (#vendasdo) não encontrada após 6s. Redirecionando direto..."
            );
            if (urlClientId) {
              sessionStorage.setItem(sessionKey, "true");
              window.location.href = `${ORIGEM}/admin/estoque/cliente/${urlClientId}/vendas/`;
            }
          }
        }, 200);
        return () => clearInterval(interval);
      }
    }
  }, [collectedData, shouldBlockRedirectForCheck, comodatoCheckStatus]);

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

                  const desvMatch = text.match(
                    /desvinculad[^a-z0-9]*(?:onu[^a-z0-9]*)?((?:ALCL|NBEL|FHTT)\w+)/i
                  );
                  if (desvMatch && desvMatch[1]) {
                    foundSerial = desvMatch[1].toUpperCase();
                  }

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

                          if (window.location.pathname.includes("/vendas/")) {
                            const doc = getDocument();
                            comodatoTable = doc.querySelector(
                              '.tablelistcomodato, table[id*="comodato"], table[class*="comodato"]'
                            );
                          }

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

  useEffect(() => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem || !collectedData) return;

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
        nextContractId = await updateQueueStatusAndAdvance(
          queueId || "",
          finalStatus
        );
        toast.success(
          `Fila atualizada: Contrato ${queueId || "atual"} processado!`
        );
      } else {
        toast.info("Comodato finalizado.");
      }

      sessionStorage.removeItem("comodato_saved_contract_id");
      sessionStorage.removeItem("comodato_active_contract_id");
      if (queueId) {
        sessionStorage.removeItem(`comodato_already_checked_${queueId}`);
        sessionStorage.removeItem(`comodato_vendas_clicked_${queueId}`);
      }
      const clientId = getClientIdFromPage();
      if (clientId) {
        sessionStorage.removeItem(`comodato_collect_attempted_${clientId}`);
      }

      // REGRA IMPORTANTE: NÃO feche a aba se estivermos no SGP .35 (origem)
      const isOrigem = window.location.host.includes("35");
      if (!isOrigem) {
        toast.info("Fechando página em instantes...");
        setTimeout(() => {
          chrome.runtime.sendMessage<BackgroundRequest, BackgroundResponse>({
            type: "CLOSE_TAB",
          });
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

  useEffect(() => {
    if (
      !uiSettings?.isFullyAutomatic ||
      !uiSettings?.isEnabled ||
      !uiSettings?.isMasterEnabled ||
      isAutomating
    )
      return;

    const runAutomation = async () => {
      if (!window.location.host.includes("53")) return;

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
        if (btnCadastrar && !getFlag("kitChoiceClicked")) {
          console.log("[Comodato] Iniciando novo cadastro...");
          setFlag("kitChoiceClicked", true);
          setIsAutomating(true);
          btnCadastrar.click();
        }
      }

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

        if (getFlag("comodatoFilled")) return;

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

            const nameParts = expectedName
              .split(/\s+/)
              .filter((p: string) => p.length > 2);
            const firstName = nameParts[0] || "";
            const secondName = nameParts[1] || "";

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
              setFlag("comodatoFilled", true);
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
            setFlag("comodatoFilled", true);
            console.log(
              `[Comodato] Formulário carregado e opções disponíveis em ${Date.now() - startCheck}ms. Preenchendo...`
            );
            handleFillComodato();
          } else if (Date.now() - startCheck > 10000) {
            // Timeout de segurança após 10 segundos
            clearInterval(checkInterval);
            setFlag("comodatoFilled", true);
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

    const baseUrlDestino = DESTINO;

    const targetClientId = await searchClienteDestino(search, baseUrlDestino, {
      clienteIdOrigem: collected.clienteIdOrigem,
      contratoIdOrigem: collected.contratoIdOrigem,
      nomeCliente: collected.nomeCliente,
      documentoCliente: collected.documentoCliente,
    });

    if (targetClientId) {
      console.log(
        `[Comodato] Cliente destino encontrado: ${targetClientId}. Abrindo formulário de cadastro...`
      );
      toast.success(`Redirecionando via ID do cliente ${targetClientId}`);
      const urlDestino = `${baseUrlDestino}/admin/djadmin/?extra=estoque/comodato/add&cliente_id=${targetClientId}`;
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
      toast.error(
        'Aba "Comodato / Venda" não encontrada. Entre em um contrato.'
      );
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

  useEffect(() => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem || !collectedData) return;

    // Se a busca/transição estiver ativa, pula a verificação automática
    const isSearchInProgress =
      sessionStorage.getItem("sgp_search_in_progress") === "true";
    if (isSearchInProgress) return;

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

      if (!collectedData.documentoCliente && !collectedData.loginOriginal)
        return;

      setComodatoCheckStatus("checking");
      sessionStorage.setItem(checkKey, "checking");

      console.log(
        `%c[Comodato AutoCheck] >>> Verificando se contrato ${activeContractId} já possui comodato no .53...`,
        "font-weight:bold;color:#ff9800"
      );
      console.log(
        `[Comodato AutoCheck] Cliente: ${collectedData.nomeCliente || "---"}, Documento: ${collectedData.documentoCliente || "---"}, Login: ${collectedData.loginOriginal || "---"}`
      );

      const search = extractSearchTerm(
        collectedData.documentoCliente,
        collectedData.loginOriginal
      );

      if (!search) {
        console.log(
          `[Comodato AutoCheck] Sem documento/login para buscar. Status: not_launched`
        );
        setComodatoCheckStatus("not_launched");
        sessionStorage.setItem(checkKey, "not_launched");
        return;
      }
      console.log(
        `[Comodato AutoCheck] Termo de busca: "${search}". Buscando cliente no .53...`
      );

      const baseUrlDestino = DESTINO;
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
        console.log(
          `[Comodato AutoCheck] Cliente não encontrado no .53. Status: not_launched`
        );
        setComodatoCheckStatus("not_launched");
        sessionStorage.setItem(checkKey, "not_launched");
        return;
      }
      console.log(
        `[Comodato AutoCheck] Cliente encontrado no .53: ID ${targetClientId}. Buscando comodatos...`
      );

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

          if (hasMatch) {
            setComodatoCheckStatus("launched");
            sessionStorage.setItem(checkKey, "launched");
            console.log(
              `%c[Comodato AutoCheck] >>> CONTRATO ${activeContractId} JÁ POSSUI COMODATO no .53! Pulando...`,
              "font-weight:bold;color:#f44336"
            );
            if (checkResult.comodatosRaw) {
              console.log(
                `[Comodato AutoCheck] Comodatos encontrados:`,
                checkResult.comodatosRaw
              );
            }
            toast.warning(
              `Contrato ${activeContractId} já possui comodato lançado no .53! Pulando...`,
              4000
            );
            setTimeout(() => {
              handleFinishComodato("já lançado");
            }, 1500);
            return;
          }
          console.log(
            `[Comodato AutoCheck] Nenhum comodato corresponde ao contrato ${activeContractId}. Status: not_launched`
          );
        } else {
          console.log(
            `[Comodato AutoCheck] Nenhum comodato encontrado para o cliente ${targetClientId} no .53. Status: not_launched`
          );
        }
        toast.success(
          `Contrato ${activeContractId}: nenhum comodato encontrado ✅`,
          3000
        );
        setComodatoCheckStatus("not_launched");
        sessionStorage.setItem(checkKey, "not_launched");
      } catch (e) {
        const errMsg = e instanceof Error ? e.message : String(e);
        console.error(
          "[Comodato AutoCheck] Erro ao verificar comodatos existentes:",
          errMsg
        );
        toast.warning(
          `Contrato ${activeContractId}: verificação falhou (${errMsg.slice(0, 60)})`,
          4000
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
