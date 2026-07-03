import { useCallback, useEffect, useRef, useState } from "react";
import { storage } from "../../../lib/storage";
import { toast } from "../../../lib/toast";
import type { MigrationData } from "../../../types/migration";
import {
  getClientIdFromPage,
  getContractIdFromPage,
  getDialogContractId,
} from "../automation/comodatoDomUtils";

export const useComodatoFindSuggestion = (
  collectedData: MigrationData | null,
  setCollectedData: (data: MigrationData | null) => void
) => {
  const [suggestedEquipment, setSuggestedEquipment] = useState<{
    id: string;
    label: string;
    serial?: string;
  } | null>(null);
  const [isSearchingSuggestion, setIsSearchingSuggestion] = useState(false);

  const searchInProgressRef = useRef(false);
  const hasSearchedRef = useRef(false);

  useEffect(() => {
    hasSearchedRef.current = !!collectedData?.hasSearchedSuggestion;
  }, [collectedData]);

  const handleFindSuggestion = useCallback(
    async (isManual = false, fallbackContractId?: string) => {
      if (searchInProgressRef.current) return;
      if (hasSearchedRef.current && !isManual) return;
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
          return;
        }

        let activeLogin = collectedData?.loginOriginal || "";
        let suggestedEquipmentFound: typeof suggestedEquipment = null;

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
              const response = await fetch(contratosUrl);
              const html = await response.text();
              const doc = new DOMParser().parseFromString(html, "text/html");

              const contratosTab =
                doc.getElementById("contratos") ||
                doc.querySelector("#contratos");
              if (contratosTab) {
                const rows = Array.from(contratosTab.querySelectorAll("tr"));

                for (const row of rows) {
                  const rowText = row.innerText || row.textContent || "";
                  const cleanRowText = rowText.replace(/\s+/g, "");
                  if (cleanRowText.includes(activeContractId)) {
                    const loginMatch = rowText.match(
                      /Login:\s*([a-z0-9_.-]+)/i
                    );
                    if (loginMatch?.[1]) {
                      activeLogin = loginMatch[1].trim();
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
                      if (activeLogin) break;
                    }

                    const cells = Array.from(row.querySelectorAll("td"));
                    for (const cell of cells) {
                      const val = cell.innerText.trim();
                      if (
                        val &&
                        /^[a-z0-9_.-]+$/i.test(val) &&
                        val.length >= 3 &&
                        Number.isNaN(Number(val)) &&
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

        if (activeLogin && activeLogin !== collectedData?.loginOriginal) {
          const updated = {
            ...collectedData,
            loginOriginal: activeLogin,
          } as MigrationData;
          await storage.setMigrationData(updated);
          setCollectedData(updated);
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
                  if (desvMatch?.[1]) {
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
                            const doc = document;
                            const iframe = Array.from(
                              doc.querySelectorAll("iframe")
                            ).find((f) => {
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
                            const vendasDoc = iframe?.contentDocument || doc;
                            comodatoTable = vendasDoc.querySelector(
                              '.tablelistcomodato, table[id*="comodato"], table[class*="comodato"]'
                            );
                          }

                          if (!comodatoTable) {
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
                                  break;
                                }
                                if (
                                  rowText.includes("TP-LINK") ||
                                  rowText.includes("TPLINK")
                                ) {
                                  detectedRoteador = "fiberhome_tplink";
                                  labelRoteador = "FIBERHOME + TP-Link";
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
        }
      } finally {
        setIsSearchingSuggestion(false);
        searchInProgressRef.current = false;
      }
    },
    [collectedData, setCollectedData]
  );

  useEffect(() => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem || !collectedData) return;

    const isVendasPage = window.location.pathname.includes("/vendas/");
    if (!isVendasPage) return;

    const urlClientId = getClientIdFromPage();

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
      return;
    }

    if (collectedData.hasSearchedSuggestion) return;

    const autoFind = async () => {
      console.log(
        "[AutoPalpite] Iniciando busca automática para contrato",
        collectedData?.searchContractId
      );
      let fallbackId: string | undefined;
      try {
        const globalQ = await storage.getGlobalQueue();
        if (globalQ?.queue?.[globalQ.index]) {
          fallbackId = globalQ.queue[globalQ.index];
        }
      } catch (e) {
        console.error("Erro ao ler fila global para palpite:", e);
      }
      handleFindSuggestion(false, fallbackId);
    };

    const timer = setTimeout(autoFind, 2000);
    return () => clearTimeout(timer);
  }, [collectedData, handleFindSuggestion]);

  return {
    suggestedEquipment,
    setSuggestedEquipment,
    isSearchingSuggestion,
    handleFindSuggestion,
  };
};
