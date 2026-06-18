import React, { useState, useEffect, useCallback, useRef } from "react";
import { detectScreen } from "../../../lib/detect";
import { storage, type WorkMode } from "../../../lib/storage";
import { sgp, clickOrSimulate } from "../../../lib/sgp";
import { toast } from "../../../lib/toast";
import { SELECTORS } from "../../../lib/selectors";
import type { MigrationData, StepId } from "../../../types/migration";
import { useMigrationAutomation } from "../../../content/hooks/useMigrationAutomation";
import {
  isOfflineElement,
  getServiceIssue,
  getTextDeep,
  findContractLink,
  isCorrectTab,
} from "../../../lib/domHelpers";
import { playNotificationSound } from "../../../lib/notifications";

interface UseMigrationProps {
  data: MigrationData;
  setData: React.Dispatch<React.SetStateAction<MigrationData>>;
  updateData: (newData: Partial<MigrationData>) => Promise<MigrationData>;
  isMasterEnabled: boolean;
  isEnabled: boolean;
  setIsEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  isReady: boolean;
  isFullyAutomatic: boolean;
  autoSkipOfflineAndMigrated: boolean;
  autoNextInQueue: boolean;
  disableAutoStartTimer: boolean;
  disableOltAltoAlert: boolean;
  skipResetOnu: boolean;
  autoConfirm: boolean;
  isSimulationMode: boolean;
  queue: string[];
  queueIndex: number;
  updateQueueStatus: (id: string, status: string) => Promise<void>;
  getMyQueueId: () => Promise<string | null>;
  handleNextInQueue: () => Promise<void>;
  isProcessing: React.MutableRefObject<boolean>;
  workMode: WorkMode;
  initialData: MigrationData;
}

export const useMigration = ({
  data,
  setData,
  updateData,
  isMasterEnabled,
  isEnabled,
  setIsEnabled,
  isReady,
  isFullyAutomatic,
  autoSkipOfflineAndMigrated,
  autoNextInQueue,
  disableAutoStartTimer,
  disableOltAltoAlert,
  skipResetOnu,
  autoConfirm,
  isSimulationMode,
  queue,
  queueIndex,
  updateQueueStatus,
  getMyQueueId,
  handleNextInQueue,
  isProcessing,
  workMode,
  initialData,
}: UseMigrationProps) => {
  const [provisionCountdown, setProvisionCountdown] = useState(0);
  const [hasSignal] = useState(false);
  const [isSgpLoadingPower] = useState(false);
  const [refreshCountdown, setRefreshCountdown] = useState(0);
  const [startMigrationCountdown, setStartMigrationCountdown] = useState(0);
  const [isNavigatingToTl1, setIsNavigatingToTl1] = useState(false);
  const [hasTerminalError, setHasTerminalError] = useState(false);
  const [hasOpticsData, setHasOpticsData] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [isMigrated, setIsMigrated] = useState(false);
  const [isLinkedContractDetected, setIsLinkedContractDetected] =
    useState(false);
  const [currentServiceStatus, setCurrentServiceStatus] = useState("");

  const lastHref = useRef(window.location.href);
  const lastFinishedUrl = useRef<string | null>(null);
  const lastRedirect = useRef({ url: "", time: 0 });
  const vigiaTimer = useRef<number | null>(null);

  const screen = detectScreen();

  // Ponte centralizador das automações de baixo nível e manipulação direta da DOM do SGP
  const automation = useMigrationAutomation({
    data,
    updateData,
    initialData,
    isFullyAutomatic,
    isProcessing,
    queue,
    queueIndex,
    autoSkipOfflineAndMigrated,
    autoNextInQueue,
    updateQueueStatus,
    getMyQueueId,
    handleNextInQueue,
    setData,
    setIsEnabled,
    lastFinishedUrl,
  });

  const handleConfirmGathered = useCallback(async () => {
    const missing: string[] = [];
    if (!data.loginOriginal) missing.push("Login");
    if (!data.serial) missing.push("Serial ONU");
    if (!data.oltNome) missing.push("OLT");
    if (!data.templateNome) missing.push("Template");

    if (missing.length > 0) {
      const msg = `Aviso: Os seguintes dados mínimos necessários não foram coletados:\n${missing.map((m) => `- ${m}`).join("\n")}\n\nDeseja confirmar e iniciar a migração mesmo assim?`;
      if (!window.confirm(msg)) {
        return;
      }
    }

    const newSteps = Array.from(
      new Set([...data.completedSteps, "collect"])
    ) as StepId[];

    await updateData({
      status: "confirming",
      completedSteps: Array.from(new Set(newSteps)) as StepId[],
      timestamp: Date.now(),
    });
  }, [data, updateData]);

  // Listener para aguardar confirmação de sessão desconectada
  useEffect(() => {
    const handleSessionDisconnected = () => {
      console.log("[Sidebar] SGP_SESSION_DISCONNECTED_CONFIRMED recebido!");
      toast.success("Sessão desconectada com sucesso no SGP!");
      updateData({ session_disconnected: true });
    };

    window.addEventListener(
      "SGP_SESSION_DISCONNECTED_CONFIRMED",
      handleSessionDisconnected
    );
    return () => {
      window.removeEventListener(
        "SGP_SESSION_DISCONNECTED_CONFIRMED",
        handleSessionDisconnected
      );
    };
  }, [updateData]);

  // Monitor especial de OLT NOKIA ALTO
  useEffect(() => {
    if (
      !disableOltAltoAlert &&
      data.oltNome === "OLT NOKIA ALTO - 192.168.140.10" &&
      data.serial?.startsWith("ALCL")
    ) {
      toast.warning("Atenção: OLT NOKIA ALTO Detectada!", 10000);
    }
  }, [data.oltNome, data.serial, disableOltAltoAlert]);

  // =========================================================================
  // 🔄 LOOP DE MONITORAMENTO GLOBAL (POLLING DE 500MS)
  // =========================================================================
  useEffect(() => {
    const interval = setInterval(async () => {
      let contextValid = true;
      try {
        contextValid = !!(chrome && chrome.runtime && chrome.runtime.id);
      } catch {
        contextValid = false;
      }

      if (!contextValid) {
        console.warn(
          "[Sidebar] Contexto da extensão invalidado (atualizada/recarregada). Parando automação."
        );
        clearInterval(interval);
        return;
      }

      if (!isMasterEnabled || !isEnabled || !isReady) return;

      const activeScreen = detectScreen();

      // Bloqueio Global p/ Idle
      if (
        data.status === "idle" &&
        activeScreen !== "origem_servico" &&
        activeScreen !== "origem_servico_list" &&
        activeScreen !== "origem_cliente"
      ) {
        return;
      }

      const path = window.location.pathname;
      const idInUrl =
        path.match(
          /\/(?:internet|contrato|servicos|onu|cliente)\/(\d+)\//
        )?.[1] ||
        path.match(/\/cliente\/(\d+)/)?.[1] ||
        path.match(/\/contrato\/(\d+)/)?.[1];

      // Resetar trava se a URL mudou
      if (lastHref.current !== window.location.href) {
        lastHref.current = window.location.href;
        console.log("[Sidebar] URL mudou. Resetando trava de processamento.");
        isProcessing.current = false;
        delete window._login_warned_1;
        delete window._service_issue_warned;
        delete window._status_warned;
        delete window._duplicate_migrated_warned;
        delete window._duplicate_active_warned;
      }

      // Detecção de Status do Serviço (Real-time)
      const statusEl = document.querySelector(SELECTORS.origem.serviceStatus);
      const statusText = statusEl?.textContent?.trim().toLowerCase() || "";
      if (statusText !== currentServiceStatus) {
        setCurrentServiceStatus(statusText);
      }

      // TRAVA DE SEGURANÇA: Para se exceder 10 tentativas
      if ((data.retryCount || 0) >= 10) {
        const blockedTitle = `❌ BLOQUEADO (Loop): ${data.loginOriginal || data.nomeCliente}`;
        if (document.title !== blockedTitle) document.title = blockedTitle;
        return;
      }

      const isOrigem = !window.location.host.includes("53");

      const isOriginDone =
        data.status.startsWith("destino_") ||
        (data.completedSteps || []).includes("deauth_onu" as StepId);
      if (
        isOrigem &&
        isOriginDone &&
        autoNextInQueue &&
        queue &&
        queue.length > 0
      ) {
        if (!isProcessing.current) {
          isProcessing.current = true;
          const oldSearchId = data.searchContractId;
          console.log(
            "[Sidebar] Trabalho da origem concluído. Avançando a fila..."
          );
          if (oldSearchId) {
            await updateQueueStatus(oldSearchId, "concluido .35");
          }
          if (queueIndex < queue.length - 1) {
            toast.success(
              "Origem concluída! Carregando próximo cliente da fila...",
              3000
            );
            await storage.clearMigrationData();
            setData(initialData);
            isProcessing.current = false;
            await handleNextInQueue();
          } else {
            toast.success(
              "Pronto! Fila de origem totalmente processada.",
              3000
            );
            await storage.clearMigrationData();
            setData(initialData);
            isProcessing.current = false;
          }
        }
        return;
      }

      // Bloqueio de Segurança: Não rodar automação se a aba não pertencer ao cliente atual
      if (
        data.status !== "idle" &&
        data.status !== "collecting" &&
        !isCorrectTab(data)
      ) {
        return;
      }

      // Automação Total - Iniciar migração automaticamente na tela de serviço com timer
      if (
        isEnabled &&
        isMasterEnabled &&
        isFullyAutomatic &&
        activeScreen === "origem_servico" &&
        data.status === "idle" &&
        !isProcessing.current &&
        lastFinishedUrl.current !== window.location.href
      ) {
        const currentLogin =
          (
            document.querySelector(SELECTORS.origem.login) as HTMLElement
          )?.innerText.trim() || "";

        if (currentLogin.endsWith("1")) {
          if (!window._login_warned_1) {
            console.log(
              "[Sidebar] Login já termina com '1'. Ignorando automação total para segurança."
            );
            window._login_warned_1 = true;
            toast.warning("Automação pausada: Login já termina com '1'.", 5000);
          }
          return;
        }

        // VERIFICAR SE JÁ ESTÁ SENDO MIGRADO OU SE JÁ FOI CONCLUÍDO
        const checkResult =
          await storage.isAlreadyMigratedOrActive(currentLogin);
        if (checkResult.migrated) {
          if (!window._duplicate_migrated_warned) {
            window._duplicate_migrated_warned = true;
            toast.warning(
              `Cliente "${currentLogin}" já consta como MIGRADO no histórico.`,
              8000
            );

            // PULAR AUTOMATICAMENTE
            const searchId = await getMyQueueId();
            if (
              queue &&
              queue.length > 0 &&
              queueIndex < queue.length - 1 &&
              autoSkipOfflineAndMigrated
            ) {
              if (searchId)
                updateQueueStatus(searchId, "já migrado (pulo auto)");
              toast.info("Pulando para o próximo da fila...");
              setTimeout(() => handleNextInQueue(), 2000);
            } else if (searchId) {
              updateQueueStatus(searchId, "já migrado");
            }
          }
          return;
        }
        if (checkResult.active) {
          if (!window._duplicate_active_warned) {
            window._duplicate_active_warned = true;
            toast.warning(
              `Cliente "${currentLogin}" já está sendo migrado em OUTRA ABA (Tab: ${checkResult.otherTabId}).`,
              8000
            );
          }
          return;
        }

        // VERIFICAÇÃO DE STATUS ONLINE
        const serviceIssue = getServiceIssue(document);
        const stepsCount = (data.completedSteps || []).length;

        if (isOffline !== (serviceIssue === "offline"))
          setIsOffline(serviceIssue === "offline");
        if (isMigrated !== (serviceIssue === "migrated"))
          setIsMigrated(serviceIssue === "migrated");

        if (serviceIssue && data.status === "idle" && stepsCount === 0) {
          const isMigrated = serviceIssue === "migrated";
          if (!window._service_issue_warned) {
            console.log(
              `[Sidebar] Problema detectado: ${serviceIssue}. Cancelando automação automática.`
            );
            window._service_issue_warned = true;

            const errorMsg = isMigrated
              ? "Cliente JÁ MIGRADO!"
              : "Cliente OFFLINE!";
            const statusStr = isMigrated
              ? "já migrado (skipado)"
              : "offline (skipado)";

            toast.error(errorMsg, 10000);

            // PULAR AUTOMATICAMENTE
            const searchId = await getMyQueueId();
            if (
              queue &&
              queue.length > 0 &&
              queueIndex < queue.length - 1 &&
              autoSkipOfflineAndMigrated
            ) {
              if (searchId) updateQueueStatus(searchId, statusStr);
              toast.info(
                isMigrated
                  ? "Pulando cliente já migrado..."
                  : "Pulando cliente offline na fila...",
                3000
              );
              setTimeout(() => handleNextInQueue(), 2500);
            } else if (searchId) {
              await updateQueueStatus(searchId, statusStr);
            }
          }
          return;
        }

        if (disableAutoStartTimer) {
          console.log(
            "[Sidebar] Automação TOTAL: Timer desativado. Iniciando migração imediatamente..."
          );
          automation.handleStartMigration(false);
          return;
        }

        if (!window._start_migration_timer_started) {
          window._start_migration_timer_started = Date.now();
          setStartMigrationCountdown(2);
        } else {
          const now = Date.now();
          const started = window._start_migration_timer_started || 0;
          const elapsed = Math.floor((now - started) / 1000);
          const remaining = Math.max(0, 2 - elapsed);

          if (remaining !== startMigrationCountdown) {
            setStartMigrationCountdown(remaining);
          }

          if (remaining === 0 && !isProcessing.current) {
            delete window._start_migration_timer_started;
            console.log(
              "[Sidebar] Automação TOTAL: Temporizador esgotado. Iniciando migração..."
            );
            automation.handleStartMigration(false);
          }
        }
      } else {
        if (window._start_migration_timer_started) {
          delete window._start_migration_timer_started;
        }
        if (startMigrationCountdown !== 0) {
          setStartMigrationCountdown(0);
        }
      }

      // Auto-entrar no contrato após busca por ID/Contrato (.35)
      if (
        activeScreen === "origem_servico_list" &&
        !isProcessing.current &&
        workMode === "migration"
      ) {
        const urlParams = new URLSearchParams(window.location.search);
        const shouldAutoEnter = urlParams.get("ext_auto_enter") === "true";
        const searchId =
          urlParams.get("id") ||
          urlParams.get("contrato") ||
          data.searchContractId;

        if (shouldAutoEnter || searchId) {
          const links = Array.from(
            document.querySelectorAll('a[href*="/admin/servicos/internet/"]')
          ) as HTMLElement[];
          const detailLinks = links.filter((l) =>
            l.getAttribute("href")?.match(/\/internet\/\d+\//)
          );

          if (detailLinks.length === 1) {
            const targetLink = detailLinks[0];
            const row = targetLink.closest("tr");

            const serviceIssue = getServiceIssue(row);
            const stepsCount = (data.completedSteps || []).length;

            if (serviceIssue && data.status === "idle" && stepsCount === 0) {
              if (!window._offline_warned_list) {
                const isMigrated = serviceIssue === "migrated";
                console.log(
                  `[Sidebar] Cliente único encontrado na lista, mas está ${serviceIssue.toUpperCase()}. Ignorando auto-enter.`
                );
                window._offline_warned_list = true;
                const statusStr = isMigrated
                  ? "já migrado (skipado)"
                  : "offline (skipado)";
                if (searchId) await updateQueueStatus(searchId, statusStr);

                if (
                  autoSkipOfflineAndMigrated &&
                  isFullyAutomatic &&
                  queue &&
                  queueIndex < queue.length - 1
                ) {
                  toast.info(
                    isMigrated
                      ? "Pulando cliente já migrado..."
                      : "Pulando cliente offline na fila...",
                    2000
                  );
                  setTimeout(handleNextInQueue, 1500);
                } else {
                  toast.warning(
                    isMigrated
                      ? "Cliente único encontrado, mas já está MIGRADO."
                      : "Cliente único encontrado, mas está OFFLINE."
                  );
                }
              }
            } else {
              console.log(
                "[Sidebar] Resultado único encontrado após busca. Entrando automaticamente..."
              );
              isProcessing.current = true;
              targetLink.click();
            }
          } else if (detailLinks.length > 1 && searchId) {
            const exactMatch = detailLinks.find((l) =>
              l.getAttribute("href")?.includes(`/${searchId}/`)
            );
            if (exactMatch) {
              const row = exactMatch.closest("tr");
              const serviceIssue = getServiceIssue(row);
              const stepsCount = (data.completedSteps || []).length;

              if (serviceIssue && data.status === "idle" && stepsCount === 0) {
                if (!window._offline_warned_list) {
                  const isMigrated = serviceIssue === "migrated";
                  window._offline_warned_list = true;
                  const statusStr = isMigrated
                    ? "já migrado (skipado)"
                    : "offline (skipado)";
                  if (searchId) await updateQueueStatus(searchId, statusStr);

                  if (
                    autoSkipOfflineAndMigrated &&
                    isFullyAutomatic &&
                    queue &&
                    queueIndex < queue.length - 1
                  ) {
                    toast.info(
                      isMigrated
                        ? "Pulando cliente já migrado..."
                        : "Pulando cliente offline na fila...",
                      2000
                    );
                    setTimeout(handleNextInQueue, 1500);
                  } else {
                    toast.warning(
                      isMigrated
                        ? "Contrato encontrado, mas já está MIGRADO."
                        : "Contrato encontrado, mas está OFFLINE."
                    );
                  }
                }
              } else {
                console.log(
                  "[Sidebar] Resultado exato encontrado. Entrando..."
                );
                isProcessing.current = true;
                exactMatch.click();
              }
            }
          }
        }
      }

      // Auto-clicar na aba Contratos e entrar no contrato correto (.35)
      if (
        activeScreen === "origem_cliente" &&
        !isProcessing.current &&
        workMode === "migration"
      ) {
        const urlParams = new URLSearchParams(window.location.search);
        const searchId =
          urlParams.get("id") ||
          urlParams.get("contrato") ||
          data.searchContractId;

        if (searchId) {
          const tabContratos = document.querySelector(
            'a#contratosdo, a[href="#contratos"]'
          ) as HTMLElement;
          if (tabContratos) {
            const li = tabContratos.closest("li");
            const isTabActive =
              li?.classList.contains("ui-tabs-active") ||
              li?.classList.contains("ui-state-active");

            if (!isTabActive) {
              console.log("[Sidebar] Clicando na aba Contratos...");
              tabContratos.click();
            } else {
              const rows = Array.from(
                document.querySelectorAll(
                  "#contratos table tbody tr, #contratos tbody tr"
                )
              ) as HTMLElement[];
              const targetRow = rows.find((row) => {
                const cells = Array.from(row.querySelectorAll("td"));
                return cells.some(
                  (cell) => cell.textContent?.trim() === String(searchId)
                );
              });

              if (targetRow) {
                const hasLinkedContract =
                  targetRow.textContent?.includes("Contrato:");
                if (hasLinkedContract) {
                  if (!isLinkedContractDetected)
                    setIsLinkedContractDetected(true);
                  if (!window._linked_warned) {
                    window._linked_warned = true;
                    toast.error(
                      "⚠️ ALERTA: Contrato VINCULADO detectado! Verifique antes de prosseguir.",
                      10000
                    );
                  }
                  return;
                } else if (isLinkedContractDetected) {
                  setIsLinkedContractDetected(false);
                }

                const serviceIssue = getServiceIssue(targetRow);
                const stepsCount = (data.completedSteps || []).length;

                if (
                  serviceIssue &&
                  data.status === "idle" &&
                  stepsCount === 0
                ) {
                  if (!window._offline_warned_list) {
                    const isMigrated = serviceIssue === "migrated";
                    console.log(
                      `[Sidebar] Contrato encontrado na tabela, mas está ${serviceIssue.toUpperCase()}. Ignorando auto-enter.`
                    );
                    window._offline_warned_list = true;
                    const statusStr = isMigrated
                      ? "já migrado (skipado)"
                      : "offline (skipado)";
                    if (searchId) await updateQueueStatus(searchId, statusStr);

                    if (
                      autoSkipOfflineAndMigrated &&
                      isFullyAutomatic &&
                      queue &&
                      queueIndex < queue.length - 1
                    ) {
                      toast.info(
                        isMigrated
                          ? "Pulando cliente já migrado..."
                          : "Pulando cliente offline na fila...",
                        2000
                      );
                      setTimeout(handleNextInQueue, 1500);
                    } else {
                      toast.warning(
                        isMigrated
                          ? "Contrato encontrado, mas já está MIGRADO no servidor .35."
                          : "Contrato encontrado, mas está OFFLINE no servidor .35."
                      );
                    }
                  }
                } else {
                  const link = targetRow.querySelector(
                    'a[href*="/admin/servicos/internet/"]'
                  ) as HTMLElement;
                  if (link) {
                    console.log(
                      "[Sidebar] Contrato encontrado na tabela. Acessando serviço..."
                    );
                    isProcessing.current = true;
                    link.click();
                  }
                }
              }
            }
          }
        }
      }

      // Auto-deteção de Login Alterado na volta para a tela de serviço (.35)
      if (
        activeScreen === "origem_servico" &&
        !(data.completedSteps || []).includes("change_login") &&
        (data.completedSteps || []).includes("cancel_contract")
      ) {
        const currentLoginOnPage =
          (
            document.querySelector(SELECTORS.origem.login) as HTMLElement
          )?.innerText.trim() || "";
        const expectedAlteredLogin = (data.loginOriginal || "") + "1";

        if (
          currentLoginOnPage === expectedAlteredLogin &&
          expectedAlteredLogin.length > 3
        ) {
          console.log(
            "[Sidebar] Detectado que o login já foi alterado. Sincronizando passo..."
          );
          const updatedStepsArr = Array.from(
            new Set([...(data.completedSteps || []), "change_login"])
          ) as StepId[];
          updateData({
            completedSteps: updatedStepsArr,
            loginAlterado: currentLoginOnPage,
          });
        }
      }

      // Auto-deteção de Edição de ONU na volta para a tela de serviço (.35)
      if (
        activeScreen === "origem_servico" &&
        !(data.completedSteps || []).includes("edit_onu") &&
        (data.completedSteps || []).includes("change_login")
      ) {
        if (data.onuLogin || data.wifiPassword || data.onuPassword) {
          console.log(
            "[Sidebar] Detectado que a ONU já foi editada/coletada. Sincronizando passo..."
          );
          const updatedStepsArr = Array.from(
            new Set([...(data.completedSteps || []), "edit_onu"])
          ) as StepId[];
          updateData({ completedSteps: updatedStepsArr });
        }
      }

      // Capturar IDs (Serviço ou Contrato) no destino (.53)
      if (
        window.location.host.includes("53") &&
        idInUrl &&
        isCorrectTab(data)
      ) {
        if (path.includes("/servicos/internet/")) {
          if (data.servicoIdDestino !== idInUrl) {
            console.log(
              "[Sidebar] Capturado ID de Serviço Destino: " + idInUrl
            );
            updateData({ servicoIdDestino: idInUrl });
          }
        } else if (path.includes("/contrato/")) {
          if (data.contratoIdDestino !== idInUrl) {
            console.log("[Sidebar] Capturado ID de Contrato Destino:", idInUrl);
            updateData({ contratoIdDestino: idInUrl });
          }
        }
      }

      if (
        isEnabled &&
        isMasterEnabled &&
        activeScreen === "origem_servico" &&
        (data.status === "confirming" || data.status === "origem_cancelando") &&
        !(data.completedSteps || []).includes("cancel_contract")
      ) {
        if (!isProcessing.current) {
          console.log(
            "[Sidebar] Automação: Indo para a tela de cancelamento..."
          );
          isProcessing.current = true;
          automation.handleGoToCancel();
          setTimeout(() => {
            isProcessing.current = false;
          }, 3000);
        }
      }

      // Capturar ID do serviço no destino
      if (activeScreen === "destino_servico" && !data.servicoIdDestino) {
        const id = window.location.pathname.match(/\/internet\/(\d+)\//)?.[1];
        if (id && isCorrectTab(data)) {
          console.log(
            "[Sidebar] Capturado ID Destino validado por login: " + id
          );
          updateData({ servicoIdDestino: id });
        }
      }

      if (activeScreen === "origem_servico" && data.status === "collecting") {
        if (!data.oltNome || !data.serial || !data.ponLabel) {
          const tab = (
            Array.from(
              document.querySelectorAll("a.ui-tabs-anchor")
            ) as HTMLElement[]
          ).find(
            (el) =>
              el.textContent?.includes("FTTx Detalhes") ||
              el.innerText.includes("FTTx Detalhes") ||
              el.innerHTML.includes("FTTx Detalhes")
          );

          if (tab) {
            const li = tab.closest("li");
            const isActive =
              li &&
              (li.classList.contains("ui-tabs-active") ||
                li.classList.contains("ui-state-active") ||
                tab.getAttribute("aria-selected") === "true" ||
                li.getAttribute("aria-selected") === "true");

            if (isEnabled && isMasterEnabled && !isActive) {
              console.log(
                "[Sidebar] Faltam dados. Clicando na aba FTTx Detalhes..."
              );
              tab.click();
            } else {
              console.log("[Sidebar] Aba FTTx aberta. Coletando dados...");
              const extraData = sgp.parseFttxDetails();
              if (extraData.oltNome || extraData.serial) {
                updateData(extraData);
              }
            }
          } else {
            const extraData = sgp.parseFttxDetails();
            if (extraData.oltNome || extraData.serial) {
              updateData(extraData);
            }
          }
        }
      }

      if (
        activeScreen === "origem_onu_edit" &&
        !(data.completedSteps || []).includes("edit_onu")
      ) {
        console.log("[Sidebar] Tela de Edição detectada. Iniciando coleta...");
        automation.handleCollectOnu();
        clearInterval(interval);
      }

      if (
        activeScreen === "origem_contrato_cancel" &&
        (data.status === "confirming" || data.status === "origem_cancelando")
      ) {
        const isAlreadyCancelled = (data.completedSteps || []).includes(
          "cancel_contract"
        );
        const bodyTextLow = document.body.innerText.toLowerCase();
        const hasFidelidadeWarning =
          bodyTextLow.includes("fidelidade") ||
          bodyTextLow.includes("plano de conta") ||
          bodyTextLow.includes("multa");

        if (!isAlreadyCancelled || hasFidelidadeWarning) {
          console.log(
            "[Sidebar] Tela de cancelamento detectada. Disparando handleCancel..."
          );
          automation.handleCancel();
        }
      }

      if (
        activeScreen === "origem_login_change" &&
        (data.status === "confirming" ||
          data.status === "origem_login" ||
          data.status === "origem_cancelando") &&
        !(data.completedSteps || []).includes("change_login")
      ) {
        console.log(
          "[Sidebar] Tela de alteração de login detectada. Disparando handleChangeLogin..."
        );
        automation.handleChangeLogin();
      }

      // Auto-abrir aba FTTx Detalhes e prosseguir com as ações da ONU (Editar / Descadastrar)
      if (
        activeScreen === "origem_servico" &&
        (data.completedSteps || []).includes("change_login") &&
        !(data.completedSteps || []).includes("deauth_onu")
      ) {
        if (!data.session_disconnected) {
          updateData({ session_disconnected: true });
          return;
        }

        const fttxTab = Array.from(
          document.querySelectorAll("a.ui-tabs-anchor")
        ).find((el) =>
          el.textContent?.includes("FTTx Detalhes")
        ) as HTMLElement;
        if (fttxTab) {
          const li = fttxTab.closest("li");
          const isInactive =
            li &&
            !li.classList.contains("ui-tabs-active") &&
            li.getAttribute("aria-selected") !== "true";
          if (isInactive) {
            console.log(
              "[Sidebar] Abrindo aba FTTx Detalhes automaticamente..."
            );
            fttxTab.click();
          } else {
            const isFttxLoaded =
              document.querySelector(SELECTORS.origem.btnEditOnu) ||
              document.querySelector(SELECTORS.origemOnu.btnDeauth);

            if (isFttxLoaded && !isProcessing.current) {
              const needsEditOnu = !(
                data.serial &&
                ((data.serial || "").trim().toUpperCase().startsWith("FHTT") ||
                  (data.serial || "").trim().toUpperCase().startsWith("NBEL"))
              );

              if (
                isEnabled &&
                isMasterEnabled &&
                !(data.completedSteps || []).includes("edit_onu") &&
                needsEditOnu
              ) {
                if (data.status !== "origem_editando_onu" && isFullyAutomatic) {
                  console.log(
                    "[Sidebar] Automação (Full): Iniciando coleta (Editar ONU)..."
                  );
                  isProcessing.current = true;
                  updateData({ status: "origem_editando_onu" }).then(() => {
                    sgp.goToEditOnu();
                  });
                }
              } else if (
                isEnabled &&
                isMasterEnabled &&
                !(data.completedSteps || []).includes("deauth_onu")
              ) {
                if (
                  data.status !== "origem_descadastrando" &&
                  isFullyAutomatic
                ) {
                  console.log(
                    "[Sidebar] Automação (Full): Iniciando descadastro (Deauth ONU)..."
                  );
                  automation.handleDeauth();
                }
              }
            }
          }
        }
      }

      if (
        window.location.host.includes("53") &&
        data.status === "origem_descadastrando"
      ) {
        console.log(
          "[Sidebar] Auto-correção: Ajustando status para destino_ready no servidor .53"
        );
        updateData({ status: "destino_ready" });
      }

      if (
        data.status?.startsWith("destino_") &&
        (activeScreen === "destino_servico" ||
          activeScreen === "destino_cliente" ||
          activeScreen === "destino_cliente_list") &&
        !(data.completedSteps || []).includes("find_client_destino")
      ) {
        console.log(
          "[Sidebar] Cliente encontrado no destino. Marcando etapa como concluída."
        );
        updateData({
          completedSteps: Array.from(
            new Set([...(data.completedSteps || []), "find_client_destino"])
          ) as StepId[],
        });
      }

      if (
        data.status?.startsWith("destino_") &&
        (activeScreen === "destino_servico" ||
          activeScreen === "destino_servico_info" ||
          activeScreen === "destino_cliente" ||
          activeScreen === "destino_cliente_list") &&
        (data.completedSteps || []).includes("find_client_destino") &&
        !(data.completedSteps || []).includes("activate_client")
      ) {
        if (
          isEnabled &&
          isMasterEnabled &&
          (activeScreen === "destino_cliente" ||
            activeScreen === "destino_cliente_list") &&
          !isProcessing.current
        ) {
          const links = Array.from(
            document.querySelectorAll(
              'a[href*="/admin/servicos/internet/"], a[href*="/admin/servicos/internet/detail/"], a[href*="/admin/contrato/"]'
            )
          ) as HTMLElement[];
          const targetLink = findContractLink(links, data);
          if (targetLink) {
            console.log(
              "[Sidebar] Automação: Entrando no contrato de internet encontrado..."
            );
            isProcessing.current = true;
            targetLink.click();
            return;
          }
        }

        if (
          activeScreen === "destino_servico" ||
          activeScreen === "destino_servico_info"
        ) {
          const statusText = currentServiceStatus;

          if (statusText === "inativo" || statusText === "desativado") {
            if (!window._status_warned) {
              window._status_warned = true;
              toast.warning(
                "⚠️ Atenção: Cliente INATIVO no destino. É necessário ativar antes de provisionar."
              );
            }
            if (
              isFullyAutomatic &&
              !isProcessing.current &&
              !(data.completedSteps || []).includes("activate_client")
            ) {
              const btn = document.querySelector(
                'a[href*="/status/add/"]'
              ) as HTMLElement;
              if (btn) {
                console.log("[AutoConfirm] Navegando para Ativação...");
                const contractMatch = btn
                  .getAttribute("href")
                  ?.match(/\/contrato\/(\d+)\//);
                const contratoId = contractMatch ? contractMatch[1] : "";
                if (contratoId) {
                  updateData({ contratoIdDestino: contratoId }).then(() => {
                    btn.click();
                  });
                } else {
                  btn.click();
                }
              }
            }
            return;
          }

          const btn =
            document.querySelector('a[href*="/status/add/"]') ||
            Array.from(
              document.querySelectorAll("a.button.green, a.button")
            ).find((el) => el.textContent?.includes("Status"));

          if (
            isEnabled &&
            isMasterEnabled &&
            btn &&
            !isProcessing.current &&
            isFullyAutomatic
          ) {
            console.log(
              "[Sidebar] Automação (Full): Tela de serviço detectada. Iniciando ativação..."
            );
            isProcessing.current = true;
            const contractMatch = btn
              .getAttribute("href")
              ?.match(/\/contrato\/(\d+)\//);
            const contratoId = contractMatch ? contractMatch[1] : "";
            updateData({
              status: "destino_ativando",
              ...(contratoId ? { contratoIdDestino: contratoId } : {}),
            }).then(async () => {
              await clickOrSimulate(
                btn as HTMLElement,
                "Iniciar Ativação",
                "a[href*='/status/add/']",
                isMasterEnabled
              );
            });
          }
        }
      }

      if (
        isEnabled &&
        isMasterEnabled &&
        activeScreen === "destino_status_add" &&
        !(data.completedSteps || []).includes("activate_client")
      ) {
        if (!isProcessing.current) {
          console.log(
            "[Sidebar] Automação: Tela de ativação detectada. Chamando handleActivate..."
          );
          automation.handleActivate();
        }
      }

      if (activeScreen === "destino_auth_onu") {
        if (!window._provision_timer_started) {
          window._provision_timer_started = Date.now();
          setProvisionCountdown(5);
        } else {
          const now = Date.now();
          const started = window._provision_timer_started;
          const elapsed = Math.floor((now - started) / 1000);
          const remaining = Math.max(0, 5 - elapsed);
          if (remaining !== provisionCountdown)
            setProvisionCountdown(remaining);
        }

        if (
          isEnabled &&
          isMasterEnabled &&
          !isProcessing.current &&
          !(data.completedSteps || []).includes("auth_onu") &&
          !window._auth_fill_triggered
        ) {
          window._auth_fill_triggered = true;
          if (isFullyAutomatic) {
            console.log(
              "[Sidebar] Automação (Full): Iniciando provisionamento completo..."
            );
            automation.handleProvision();
          } else {
            console.log(
              "[Sidebar] Automação (Manual): Preenchendo formulário..."
            );
            isProcessing.current = true;
            sgp.fillAuthOnu(data, false).finally(() => {
              isProcessing.current = false;
            });
          }
        }
      } else {
        delete window._provision_timer_started;
        delete window._auth_fill_triggered;
        if (provisionCountdown !== 0) setProvisionCountdown(0);
      }

      // =========================================================================
      // 📡 DETECÇÃO DE POTÊNCIA E TERMINAL TL1
      // =========================================================================
      // Lógica separada por tela:
      //
      // [destino_fttx] → Detecta potência óptica para HABILITAR o botão TL1.
      //   Nunca marca o passo tl1 aqui. A tela FTTx exibe dados ópticos estáticos
      //   antes de qualquer comando TL1 ser enviado.
      //
      // [destino_onu_tl1] → Aguarda resposta do terminal (COMPLD).
      //   Quando COMPLD detectado: marca tl1 como concluído + navega para verificar online.
      //   Quando erro detectado (DENY/SARB/etc): faz refresh após 8s para tentar novamente.
      // =========================================================================

      if (
        activeScreen === "destino_onu_tl1" ||
        activeScreen === "destino_fttx"
      ) {
        let deepText = getTextDeep(document.body);
        try {
          document.querySelectorAll("iframe").forEach((f) => {
            try {
              const doc = f.contentDocument || f.contentWindow?.document;
              if (doc) deepText += " " + getTextDeep(doc.body);
            } catch (e) {
              void e;
            }
          });
        } catch (e) {
          void e;
        }

        const bodyTextTerminal = deepText;
        const lowText = bodyTextTerminal.toLowerCase();
        const tl1Done = (data.completedSteps || []).includes("tl1");

        // Dados ópticos presentes na página (potência da ONU)
        const hasOpticsData_val =
          bodyTextTerminal.includes("optics table") ||
          bodyTextTerminal.includes("rx-signal-level") ||
          bodyTextTerminal.includes("optics count") ||
          bodyTextTerminal.includes("operational-data table") ||
          bodyTextTerminal.includes("ont-olt-distance") ||
          bodyTextTerminal.includes("COMPLD");

        // Erros reportados pelo terminal TL1 (dividido por blocos para ignorar erros não-críticos de canais de Wi-Fi)
        let hasTerminalError_local = false;
        const terminalBlocks = lowText.split(";");
        for (const block of terminalBlocks) {
          const hasBlockError =
            block.includes("deny") ||
            block.includes("sarb") ||
            block.includes("plna") ||
            block.includes("ipms") ||
            block.includes("sares") ||
            block.includes("eof") ||
            block.includes("falha");

          if (hasBlockError) {
            // Ignoramos erros do parâmetro de canal de Wi-Fi, já que o roteador fica online com sucesso
            // Também ignoramos erros de entidade já existente (IEAE / already exists)
            if (
              block.includes("channel") ||
              block.includes("already exists") ||
              block.includes("ieae")
            ) {
              console.log(
                "[Sidebar] Ignorando erro não-crítico (canal ou já cadastrado):",
                block.trim()
              );
              continue;
            }
            hasTerminalError_local = true;
            break;
          }
        }

        if (hasTerminalError_local !== hasTerminalError) {
          setHasTerminalError(hasTerminalError_local);
        }
        if (hasOpticsData_val !== hasOpticsData) {
          setHasOpticsData(hasOpticsData_val);
        }

        // --- Auto-refresh da tela FTTx enquanto aguarda potência ---
        if (
          activeScreen === "destino_fttx" &&
          isEnabled &&
          isMasterEnabled &&
          !(data.completedSteps || []).includes("tl1")
        ) {
          if (!hasOpticsData_val) {
            // Auto-start timer apenas em modo automático
            if (!window._fttx_timer_started && isFullyAutomatic) {
              window._fttx_timer_started = Date.now();
              console.log(
                "[Sidebar] Aguardando potência ONU. Auto-refresh em 15s..."
              );
            }
            // Se o timer foi acionado (auto ou via click manual), mostra countdown
            if (window._fttx_timer_started) {
              const elapsed = Math.floor(
                (Date.now() - window._fttx_timer_started) / 1000
              );
              const remaining = Math.max(0, 15 - elapsed);
              if (remaining !== refreshCountdown)
                setRefreshCountdown(remaining);

              if (elapsed >= 15) {
                console.log(
                  "[Sidebar] Auto-refresh FTTx: recarregando para verificar potência..."
                );
                delete window._fttx_timer_started;
                window.location.reload();
              }
            }
          } else if (window._fttx_timer_started) {
            // Potência detectada: limpa o timer
            delete window._fttx_timer_started;
            setRefreshCountdown(0);
          }
        }

        // --- Refresh countdown para o terminal TL1 (manual) ---
        if (activeScreen === "destino_onu_tl1") {
          const tl1Timer = (window as unknown as Record<string, unknown>)
            ._tl1_timer_started as number | undefined;
          if (tl1Timer) {
            const tl1Elapsed = Math.floor((Date.now() - tl1Timer) / 1000);
            const tl1Remaining = Math.max(0, 8 - tl1Elapsed);
            if (tl1Remaining !== refreshCountdown)
              setRefreshCountdown(tl1Remaining);

            if (tl1Elapsed >= 8) {
              delete (window as unknown as Record<string, unknown>)
                ._tl1_timer_started;
              window.location.reload();
            }
          }
        }

        if (activeScreen === "destino_onu_tl1" && !tl1Done) {
          // SUCESSO: COMPLD detectado → marca tl1 concluído (apenas se não houver erro no terminal)
          const hasCOMPLD =
            bodyTextTerminal.includes("COMPLD") && !hasTerminalError_local;

          if (
            hasCOMPLD &&
            (data.status === "destino_provisionando" ||
              data.status === "destino_ready")
          ) {
            delete window._tl1_error_refresh_attempted;
            console.log(
              "[Sidebar] TL1: COMPLD detectado. Marcando passo como concluído..."
            );
            const newSteps = Array.from(
              new Set([...(data.completedSteps || []), "tl1"])
            ) as StepId[];
            await updateData({ completedSteps: newSteps });

            if (isEnabled && isMasterEnabled && isFullyAutomatic) {
              toast.success(
                "✅ TL1 concluído com COMPLD! Verificando conexão...",
                5000
              );
              // Navega de volta para a tela de serviço para verificar se está online
              const serviceId = data.servicoIdDestino;
              if (serviceId) {
                window.location.href = `http://201.158.20.53:8000/admin/servicos/internet/${serviceId}/?tab=1`;
              } else {
                window.history.back();
              }
            } else {
              toast.success("✅ TL1 concluído com COMPLD!", 5000);
            }
          }

          // ERRO: terminal retornou erro
          if (hasTerminalError_local && !hasCOMPLD) {
            if (isEnabled && isMasterEnabled && isFullyAutomatic) {
              if (
                !isProcessing.current &&
                !window._tl1_error_refresh_scheduled &&
                !window._tl1_error_refresh_attempted
              ) {
                window._tl1_error_refresh_scheduled = true;
                window._tl1_error_refresh_attempted = true;
                console.log(
                  "[Sidebar] TL1: Erro detectado (Fase de Testes). Recarregando terminal em 8s..."
                );
                toast.warning(
                  "⚠️ Terminal TL1 retornou erro (Fase de Testes). Recarregando em 8s...",
                  8000
                );
                setTimeout(() => {
                  window.location.reload();
                }, 8000);
              } else if (
                window._tl1_error_refresh_attempted &&
                !window._tl1_error_refresh_scheduled
              ) {
                toast.error(
                  "❌ Terminal TL1: erro persistiu após reload (Fase de Testes). Verifique manualmente.",
                  0
                );
              }
            } else {
              // Modo Manual
              if (
                !(window as unknown as Record<string, unknown>)
                  ._tl1_manual_error_toast_shown
              ) {
                (
                  window as unknown as Record<string, unknown>
                )._tl1_manual_error_toast_shown = true;
                toast.error(
                  "⚠️ Terminal TL1 retornou erro (Fase de Testes). Verifique manualmente.",
                  5000
                );
              }
            }
          }
        }
      }
      // Limpa flags de erro quando sair da tela do terminal
      if (activeScreen !== "destino_onu_tl1") {
        delete window._tl1_error_refresh_scheduled;
        delete window._tl1_error_refresh_attempted;
        delete (window as unknown as Record<string, unknown>)
          ._tl1_manual_error_toast_shown;
        if ((window as unknown as Record<string, unknown>)._tl1_timer_started) {
          delete (window as unknown as Record<string, unknown>)
            ._tl1_timer_started;
          setRefreshCountdown(0);
        }
      }

      // =========================================================================
      // 🤖 AUTOMAÇÃO: Navegar para o terminal TL1 automaticamente (Modo Full Auto)
      // =========================================================================
      // Quando isFullyAutomatic está ativo, assim que potência é detectada na tela
      // FTTx, clica automaticamente no link do terminal TL1 sem aguardar o usuário.
      if (
        isEnabled &&
        isMasterEnabled &&
        isFullyAutomatic &&
        activeScreen === "destino_fttx" &&
        !isProcessing.current &&
        !(data.completedSteps || []).includes("tl1") &&
        (data.status === "destino_provisionando" ||
          data.status === "destino_ready")
      ) {
        const isFHTT_auto = (data.serial || "")
          .toUpperCase()
          .startsWith("FHTT");
        const isNBEL_auto = (data.serial || "")
          .toUpperCase()
          .startsWith("NBEL");

        if (!isNBEL_auto) {
          // Verifica se há potência (hasOpticsData já foi atualizado neste ciclo)
          if (hasOpticsData) {
            if (isFHTT_auto) {
              const resetBtn = document.querySelector(
                SELECTORS.resetOnu.btnReset
              ) as HTMLElement;
              if (resetBtn && !isProcessing.current) {
                console.log(
                  "[Sidebar] Automação (Full): Potência detectada. Resetando ONU FHTT..."
                );
                isProcessing.current = true;
                resetBtn.setAttribute("target", "_self");
                resetBtn.click();
              }
            } else {
              const tl1Btn = document.querySelector(
                'a[href*="/tl1/cmd/"]'
              ) as HTMLElement;
              if (tl1Btn && !isProcessing.current) {
                console.log(
                  "[Sidebar] Automação (Full): Potência detectada. Indo para o terminal TL1..."
                );
                isProcessing.current = true;
                tl1Btn.setAttribute("target", "_self");
                tl1Btn.click();
              }
            }
          }
        }
      }

      const isOnuAuthDone = (data.completedSteps || []).includes("auth_onu");
      const isTl1Concluded = (data.completedSteps || []).includes("tl1");
      const isFHTT = (data.serial || "").toUpperCase().startsWith("FHTT");
      const isNBEL = (data.serial || "").toUpperCase().startsWith("NBEL");

      // O TL1 só pode ser pulado automaticamente em dois casos específicos:
      // 1. NBEL: o comando TL1 é completamente desnecessário neste modelo.
      // 2. FHTT: o passo é o "Reset de ONU", que só é pulado se o usuário ativou "Pular Reset ONU".
      // ALCL/Alcatel e qualquer outra marca: o TL1 é OBRIGATÓRIO e nunca deve ser pulado.
      const shouldSkipTl1 = isNBEL || (isFHTT && skipResetOnu);

      if (
        isOnuAuthDone &&
        !(data.completedSteps || []).includes("tl1") &&
        shouldSkipTl1
      ) {
        console.log(
          `[Sidebar] Automação: TL1 pulado (modelo=${isNBEL ? "NBEL" : "FHTT+skipReset"}). Marcando como concluído.`
        );
        const newSteps = Array.from(
          new Set([...(data.completedSteps || []), "tl1"])
        ) as StepId[];
        updateData({ completedSteps: newSteps });
      }

      if (
        (activeScreen === "destino_servico" ||
          activeScreen === "destino_servico_info" ||
          activeScreen === "destino_fttx") &&
        isOnuAuthDone &&
        isTl1Concluded &&
        !(data.completedSteps || []).includes("check_online")
      ) {
        const statusConn = document.getElementById("statusconn");
        const onlineH1 = statusConn?.querySelector("h1");

        if (onlineH1 && onlineH1.innerText.toLowerCase().includes("online")) {
          console.log(
            "[Sidebar] Checkmate! Cliente ONLINE. Finalizando parte do .53."
          );
          const newSteps = Array.from(
            new Set([...(data.completedSteps || []), "check_online"])
          ) as StepId[];

          await updateData({
            completedSteps: newSteps,
            status: "done",
          });

          toast.success(
            "✨ CLIENTE ONLINE! Parte do destino concluída.",
            10000
          );

          if (vigiaTimer.current) {
            clearTimeout(vigiaTimer.current);
            vigiaTimer.current = null;
          }
        } else if (
          isEnabled &&
          isMasterEnabled &&
          activeScreen === "destino_servico_info" &&
          document.readyState === "complete"
        ) {
          if (!data.checkOnlineStartTime) {
            updateData({ checkOnlineStartTime: Date.now() });
          }
          if (!isProcessing.current && !vigiaTimer.current) {
            console.log(
              "[Sidebar] Aguardando conexão PPPoE subir... Refresh em 35s."
            );
            isProcessing.current = true;
            vigiaTimer.current = setTimeout(async () => {
              const newSteps =
                (await storage.getMigrationData())?.completedSteps || [];
              if (newSteps.includes("check_online")) {
                console.log(
                  "[Sidebar] Refresh cancelado: Cliente já está online."
                );
                vigiaTimer.current = null;
                isProcessing.current = false;
                return;
              }
              const newRetry = (data.retryCount || 0) + 1;
              console.log(
                `[Sidebar] Trava de segurança: incrementando retry para ${newRetry}/10`
              );
              await updateData({ retryCount: newRetry });
              window.location.reload();
            }, 35000);
          }
        } else if (
          isEnabled &&
          isMasterEnabled &&
          !isProcessing.current &&
          (activeScreen === "destino_servico" ||
            activeScreen === "destino_fttx")
        ) {
          let targetUrl = "";
          if (data.servicoIdDestino) {
            targetUrl = `http://201.158.20.53:8000/admin/servicos/internet/${data.servicoIdDestino}/?tab=1`;
          } else {
            const currentUrl = window.location.href;
            const baseUrl = currentUrl.split("?")[0];
            targetUrl =
              baseUrl + (baseUrl.endsWith("/") ? "?tab=1" : "/?tab=1");
          }

          if (
            targetUrl &&
            (lastRedirect.current.url !== targetUrl ||
              Date.now() - lastRedirect.current.time > 5000)
          ) {
            console.log(
              "[Sidebar] TL1 Concluído/Desnecessário. Indo para aba 1 verificar conexao..."
            );
            isProcessing.current = true;
            lastRedirect.current = { url: targetUrl, time: Date.now() };
            updateData({ checkOnlineStartTime: Date.now() });
            window.location.href = targetUrl;
          }
        }
      }

      // Auto-retornar ao contrato na origem (.35) após cancelar
      if (
        isEnabled &&
        isMasterEnabled &&
        activeScreen === "origem_cliente" &&
        (data.completedSteps || []).includes("cancel_contract") &&
        !(data.completedSteps || []).includes("change_login") &&
        data.loginOriginal
      ) {
        const links = Array.from(
          document.querySelectorAll('a[href*="/admin/servicos/internet/"]')
        ) as HTMLElement[];
        const targetLink = findContractLink(links, data);

        if (targetLink) {
          const href = targetLink.getAttribute("href");
          if (href) {
            console.log(
              "[SGP] Redirecionando automaticamente para alterar login..."
            );
            window.location.href =
              href + (href.endsWith("/") ? "login/change/" : "/login/change/");
            clearInterval(interval);
          }
        }
      }

      // Auto-retornar ao contrato se alteramos login (!deauth)
      if (
        isEnabled &&
        isMasterEnabled &&
        activeScreen === "origem_cliente" &&
        (data.completedSteps || []).includes("change_login") &&
        !(data.completedSteps || []).includes("deauth_onu") &&
        data.loginOriginal
      ) {
        const links = Array.from(
          document.querySelectorAll('a[href*="/admin/servicos/internet/"]')
        ) as HTMLElement[];
        const targetLink = findContractLink(links, data);

        if (targetLink) {
          const href = targetLink.getAttribute("href");
          if (href) {
            console.log("[SGP] Voltando para o contrato automaticamente...");
            window.location.href = href;
            clearInterval(interval);
          }
        }
      }

      if (
        isEnabled &&
        isMasterEnabled &&
        activeScreen === "destino_status_add" &&
        data.status === "destino_ativando"
      ) {
        automation.handleActivate();
        clearInterval(interval);
      }

      // Lógica de Título Dinâmico
      if (data.status !== "idle") {
        const isDone = (data.completedSteps || []).includes("check_online");
        const isBlocked = (data.retryCount || 0) >= 10;
        let prefix = isDone
          ? "✅ CONCLUÍDO"
          : isBlocked
            ? "❌ BLOQUEADO"
            : "⏳ MIGRANDO";

        if (!isDone && data.checkOnlineStartTime) {
          const elapsedSeconds =
            (Date.now() - data.checkOnlineStartTime) / 1000;
          if (elapsedSeconds > 180) {
            prefix = "⚠️ ALERTA (3min+)";
          }
        }

        const targetTitle = `${prefix}: ${data.loginOriginal || data.nomeCliente || "..."}`;
        if (document.title !== targetTitle) {
          document.title = targetTitle;
        }
      }

      const isDentroDoServico =
        activeScreen === "destino_servico" ||
        activeScreen === "destino_servico_info" ||
        activeScreen === "destino_fttx";

      if (isDentroDoServico) {
        const pathSegments = window.location.pathname.split("/");
        const internetIdx = pathSegments.indexOf("internet");
        const serviceIdDestino =
          internetIdx !== -1 ? pathSegments[internetIdx + 1] : "";

        const pageText = document.body.innerText.toLowerCase();
        const searchOrig = (data.loginOriginal || "").toLowerCase();
        const searchName = (data.nomeCliente || "").toLowerCase();

        const isCorrectClient =
          (searchOrig && pageText.includes(searchOrig)) ||
          (searchName &&
            searchName.length > 5 &&
            pageText.includes(searchName));

        if (isCorrectClient) {
          if (serviceIdDestino && data.servicoIdDestino !== serviceIdDestino) {
            console.log(
              `[Sidebar] ID de destino atualizado para o cliente atual: ${serviceIdDestino}`
            );
            updateData({ servicoIdDestino: serviceIdDestino });
          }

          if (!(data.completedSteps || []).includes("find_client_destino")) {
            console.log(
              "[Sidebar] Cliente identificado com sucesso no destino. Marcando passo..."
            );
            const newSteps = Array.from(
              new Set([...(data.completedSteps || []), "find_client_destino"])
            ) as StepId[];
            updateData({
              completedSteps: newSteps,
              servicoIdDestino: serviceIdDestino,
            });
          }

          if (
            activeScreen === "destino_servico" &&
            !(data.completedSteps || []).includes("activate_client")
          ) {
            const statusEl = document.querySelector(
              SELECTORS.origem.serviceStatus
            );
            const statusText =
              statusEl?.textContent?.trim().toLowerCase() || "";

            if (statusText.includes("ativo") || statusText.includes("uso")) {
              console.log(
                "[SGP] Serviço detectado como ATIVO/EM USO no destino."
              );
              const newSteps = Array.from(
                new Set([...data.completedSteps, "activate_client"])
              ) as StepId[];
              updateData({
                status: "destino_ready",
                completedSteps: newSteps,
              });
              if (isFullyAutomatic) {
                toast.success("Cliente ONLINE no destino!");
              }
            }
          }

          if (
            isFullyAutomatic &&
            data.status === "destino_ready" &&
            activeScreen === "destino_servico" &&
            !(data.completedSteps || []).includes("activate_client")
          ) {
            console.log(
              "[Sidebar] Fallback: status=destino_ready detectado. Tentando iniciar ativação..."
            );
            if (!isProcessing.current) {
              const btn =
                document.querySelector('a[href*="/status/add/"]') ||
                Array.from(
                  document.querySelectorAll("a.button.green, a.button")
                ).find((el) => el.textContent?.includes("Status"));
              if (btn) {
                try {
                  isProcessing.current = true;
                  const contractMatch = btn
                    .getAttribute("href")
                    ?.match(/\/contrato\/(\d+)\//);
                  const contratoId = contractMatch ? contractMatch[1] : "";
                  updateData({
                    status: "destino_ativando",
                    ...(contratoId ? { contratoIdDestino: contratoId } : {}),
                  }).then(async () => {
                    console.log(
                      "[Sidebar] Fallback: clicando no botão de ativação (fallback)."
                    );
                    await clickOrSimulate(
                      btn as HTMLElement,
                      "Iniciar Ativação (fallback)",
                      "a[href*='/status/add/']",
                      isMasterEnabled
                    );
                  });
                } catch (e) {
                  console.error(
                    "[Sidebar] Fallback: erro ao tentar iniciar ativação",
                    e
                  );
                  isProcessing.current = false;
                }
              }
            }
          }
        }
      }

      if (
        isEnabled &&
        isMasterEnabled &&
        activeScreen === "origem_servico" &&
        data.status === "collecting"
      ) {
        const isOfflineVal = isOfflineElement(document);
        if (isOfflineVal && !window._offline_alert_played) {
          window._offline_alert_played = true;
          console.log(
            "[Sidebar] Alerta sonoro: Cliente Offline detectado na origem."
          );
          playNotificationSound("alert");
        }
      }

      if (
        (activeScreen === "destino_cliente_list" ||
          activeScreen === "destino_cliente") &&
        data.loginOriginal
      ) {
        if (
          !isProcessing.current &&
          !(data.completedSteps || []).includes("auth_onu")
        ) {
          console.log("[Sidebar] Tentando entrar no contrato no destino...");
          const linkSelectors = [
            'a[href*="/admin/servicos/internet/"]',
            'a[href*="/admin/servicos/internet/detail/"]',
            'a[href*="/admin/contrato/"]',
            'a[href*="/admin/cadastro/contrato/"]',
            'a[href*="/admin/cliente/"]',
            'a[href*="/admin/cadastro/cliente/"]',
          ];

          let allLinks: HTMLElement[] = [];
          for (const selector of linkSelectors) {
            const found = Array.from(
              document.querySelectorAll(selector)
            ) as HTMLElement[];
            if (found.length > 0) {
              allLinks = [...allLinks, ...found];
            }
          }

          const seenHrefs = new Set();
          const links = allLinks.filter((link) => {
            const href = link.getAttribute("href");
            if (!href || seenHrefs.has(href)) return false;
            if (
              href.includes("/status/add/") ||
              href.includes("/change/") ||
              href.includes("/delete/") ||
              href.includes("/deauth/")
            )
              return false;
            seenHrefs.add(href);
            return true;
          });

          const targetLink = findContractLink(links, data);

          if (targetLink) {
            console.log(
              "[SGP] Alvo encontrado para redirecionamento automático!"
            );
            isProcessing.current = true;

            const href = targetLink.getAttribute("href");
            if (href && !href.startsWith("javascript:")) {
              console.log("[SGP] Redirecionando automaticamente para:", href);
              window.location.href = href;
            } else {
              console.log("[SGP] Alvo possui link javascript. Usando ponte...");
              const selector = targetLink.id
                ? `#${targetLink.id}`
                : 'a[href*="/admin/servicos/internet/"]';
              sgp.clickInMainWorld(targetLink, selector);
            }
          }
        }
      }

      if (
        (activeScreen === "destino_servico" ||
          activeScreen === "destino_servico_info") &&
        (data.completedSteps || []).includes("activate_client") &&
        !(data.completedSteps || []).includes("auth_onu")
      ) {
        const select = document.querySelector(
          SELECTORS.destino.oltSelect
        ) as HTMLSelectElement;
        const ajaxIndicator = document.querySelector("#ajax-indicator");
        const isAjaxLoading =
          ajaxIndicator &&
          (ajaxIndicator as HTMLElement).style.display !== "none";

        if (select && data.oltNome && !isAjaxLoading && !isProcessing.current) {
          const selectedText = (
            select.options[select.selectedIndex]?.text || ""
          ).toUpperCase();
          const targetText = (data.oltNome || "").toUpperCase().trim();
          const isOltCorrect = selectedText.includes(targetText);

          if (!isOltCorrect) {
            if (isFullyAutomatic) {
              console.log(
                "[Sidebar] Automação (Full): Nome da OLT não bate. Selecionando OLT correta..."
              );
              isProcessing.current = true;
              sgp.autoSelectUnauthOnu(data).then(() => {
                isProcessing.current = false;
              });
            }
          } else {
            const table = document.querySelector(SELECTORS.destino.unauthTable);
            if (table && isFullyAutomatic) {
              console.log(
                "[Sidebar] Automação (Full): OLT Correta. Buscando ONU na tabela..."
              );
              isProcessing.current = true;
              sgp.searchAndClickOnu(data.serial || "").then(() => {
                setTimeout(() => {
                  isProcessing.current = false;
                }, 4000);
              });
            }
          }
        }
      }

      if (
        activeScreen === "origem_servico" &&
        (data.completedSteps || []).includes("change_login") &&
        !(data.completedSteps || []).includes("deauth_onu")
      ) {
        const statusEl = document.querySelector(SELECTORS.origem.serviceStatus);
        const statusText = statusEl?.textContent?.trim().toLowerCase();

        if (statusText === "pendente") {
          console.log(
            "[Sidebar] Status detectado como PENDENTE. Aguardando atualização..."
          );
          if (!window._pending_refresh_set) {
            window._pending_refresh_set = true;
            toast.info(
              "Serviço está PENDENTE. Atualizando página em 4s para sincronizar...",
              4000
            );
            setTimeout(() => {
              window.location.reload();
            }, 4000);
          }
        }
      }

      if (autoConfirm && !isProcessing.current && data.status !== "idle") {
        if (screen === "origem_servico" && data.status === "collecting") {
          const hasRequiredData =
            data.loginOriginal &&
            data.serial &&
            data.oltNome &&
            data.templateNome;
          if (!hasRequiredData) {
            if (window._auto_confirm_timer) {
              delete window._auto_confirm_timer;
            }
            return;
          }
          if (!window._auto_confirm_timer) {
            window._auto_confirm_timer = true;
            toast.info("Auto-Confirmando dados em 3s...", 3000);
            setTimeout(() => {
              delete window._auto_confirm_timer;
              handleConfirmGathered();
            }, 3000);
          }
        } else if (
          screen === "destino_auth_onu" &&
          provisionCountdown === 0 &&
          !(data.completedSteps || []).includes("auth_onu")
        ) {
          const btn = document.querySelector(
            SELECTORS.destinoAuth.btnCadastrar
          ) as HTMLElement;
          if (btn) {
            console.log("[AutoConfirm] Clicando em Confirmar Cadastro...");
            const completed = Array.from(
              new Set([...(data.completedSteps || []), "auth_onu"])
            ) as StepId[];
            updateData({
              completedSteps: completed,
              status: "destino_provisionando",
            });
            await clickOrSimulate(
              btn,
              "Confirmar Cadastro",
              SELECTORS.destinoAuth.btnCadastrar
            );
          }
        } else if (
          (screen === "destino_ip_add" ||
            screen === "destino_servico" ||
            screen === "destino_servico_info") &&
          data.ip &&
          (data.completedSteps || []).includes("activate_client") &&
          !(data.completedSteps || []).includes("set_fixed_ip")
        ) {
          const hasField = document.querySelector(SELECTORS.destinoIp.ip);
          if (hasField) {
            console.log("[AutoConfirm] Preenchendo IP Fixo...");
            automation.handleSetFixedIp();
          } else if (autoConfirm && !isProcessing.current) {
            console.log(
              "[AutoConfirm] Redirecionando para aba 0 para setar IP Fixo..."
            );
            isProcessing.current = true;
            window.location.href = `http://201.158.20.53:8000/admin/servicos/internet/${data.servicoIdDestino}/?tab=0`;
          }
        } else if (
          (screen === "destino_servico" ||
            screen === "destino_ip_add" ||
            screen === "destino_servico_info") &&
          autoConfirm &&
          !isProcessing.current &&
          (data.completedSteps || []).includes("activate_client") &&
          (!data.ip || (data.completedSteps || []).includes("set_fixed_ip")) &&
          !(data.completedSteps || []).includes("auth_onu")
        ) {
          console.log("[AutoConfirm] Iniciando busca OLT/Serial...");
          automation.handleSearchOnu();
        } else if (
          (screen === "destino_servico" ||
            screen === "destino_ip_add" ||
            screen === "destino_servico_info") &&
          autoConfirm &&
          !isProcessing.current &&
          !(data.completedSteps || []).includes("activate_client")
        ) {
          const btn = document.querySelector(
            'a[href*="/status/add/"]'
          ) as HTMLElement;
          if (btn) {
            await clickOrSimulate(
              btn,
              "Navegar para Ativação",
              'a[href*="/status/add/"]'
            );
          }
        } else if (
          screen === "destino_status_add" &&
          autoConfirm &&
          !isProcessing.current &&
          !(data.completedSteps || []).includes("activate_client")
        ) {
          console.log("[AutoConfirm] Executando Ativação automática...");
          automation.handleActivate();
        }
      }
    }, 500);

    return () => clearInterval(interval);
  }, [
    autoConfirm,
    autoNextInQueue,
    autoSkipOfflineAndMigrated,
    currentServiceStatus,
    data,
    disableAutoStartTimer,
    getMyQueueId,
    automation,
    handleConfirmGathered,
    handleNextInQueue,
    hasOpticsData,
    hasSignal,
    hasTerminalError,
    isEnabled,
    isFullyAutomatic,
    isLinkedContractDetected,
    isMasterEnabled,
    isMigrated,
    isOffline,
    isProcessing,
    isReady,
    isSimulationMode,
    isSgpLoadingPower,
    provisionCountdown,
    queue,
    queueIndex,
    refreshCountdown,
    screen,
    skipResetOnu,
    startMigrationCountdown,
    updateData,
    updateQueueStatus,
    workMode,
    initialData,
    setData,
    setIsEnabled,
  ]);

  // Listener para Atalhos de Teclado
  useEffect(() => {
    const handleKeydown = async (e: KeyboardEvent) => {
      if (e.altKey && e.key === "Enter") {
        if (screen === "origem_servico" && data.status === "collecting") {
          console.log("[Shortcut] Confirmando dados da coleta (Alt+Enter)...");
          handleConfirmGathered();
        } else if (screen === "destino_auth_onu" && provisionCountdown === 0) {
          console.log(
            "[Shortcut] Confirmando cadastro no destino (Alt+Enter)..."
          );
          const btn = document.querySelector(
            SELECTORS.destinoAuth.btnCadastrar
          ) as HTMLElement;
          if (btn) {
            const completed = Array.from(
              new Set([...(data.completedSteps || []), "auth_onu"])
            ) as StepId[];
            updateData({
              completedSteps: completed,
              status: "destino_provisionando",
            });
            await clickOrSimulate(
              btn,
              "Salvar Edição ONU",
              "input[type='submit']"
            );
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeydown);
    return () => window.removeEventListener("keydown", handleKeydown);
  }, [
    screen,
    data.status,
    data.completedSteps,
    provisionCountdown,
    handleConfirmGathered,
    updateData,
  ]);

  const handleToggleStep = useCallback(
    async (id: StepId) => {
      const isDone = (data.completedSteps || []).includes(id);
      let newSteps: StepId[];
      let newStatus = data.status;

      if (isDone) {
        newSteps = (data.completedSteps || []).filter((s) => s !== id);
        if (id === "collect") newStatus = "idle";
        if (id === "activate_client") newStatus = "destino_ready";
        if (id === "auth_onu") newStatus = "destino_ready";
      } else {
        newSteps = [...(data.completedSteps || []), id];
        if (id === "collect") newStatus = "collecting";
        if (id === "auth_onu") newStatus = "destino_provisionando";
      }

      await updateData({
        completedSteps: Array.from(new Set(newSteps)) as StepId[],
        status: newStatus,
      });
    },
    [data, updateData]
  );

  return {
    provisionCountdown,
    hasSignal,
    isSgpLoadingPower,
    refreshCountdown,
    startMigrationCountdown,
    isNavigatingToTl1,
    setIsNavigatingToTl1,
    hasTerminalError,
    hasOpticsData,
    isOffline,
    isMigrated,
    isLinkedContractDetected,
    currentServiceStatus,
    isSearchingOnu: automation.isSearchingOnu,
    // Handlers migrados
    handleConfirmGathered,
    handleCollectOnu: automation.handleCollectOnu,
    handleGoToCancel: automation.handleGoToCancel,
    handleGoToChangeLogin: automation.handleGoToChangeLogin,
    handleCancel: automation.handleCancel,
    handleChangeLogin: automation.handleChangeLogin,
    handleActivate: automation.handleActivate,
    handleStartMigration: automation.handleStartMigration,
    handleOpenDestinoSearch: automation.handleOpenDestinoSearch,
    handleDeauth: automation.handleDeauth,
    handleProvision: automation.handleProvision,
    handleSetFixedIp: automation.handleSetFixedIp,
    handleSearchOnu: automation.handleSearchOnu,
    handleToggleStep,
  };
};
