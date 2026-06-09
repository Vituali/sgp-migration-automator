/**
 * 🔄 NEXUS SGP — usePollingLoop (usePollingLoop.ts)
 *
 * Hook que encapsula o loop de monitoramento de 500ms anteriormente contido
 * no corpo do Sidebar.tsx. Toda a lógica de automação é preservada integralmente.
 *
 * RESPONSABILIDADES:
 * - Detectar mudanças de tela do SGP (AJAX/DataTables sem recarregar página)
 * - Disparar automações de origem (.35): cancelar, trocar login, editar/descadastrar ONU
 * - Disparar automações de destino (.53): encontrar cliente, ativar, provisionar, verificar online
 * - Gerenciar contadores visuais (provision, refresh, startMigration)
 * - Gerenciar a vigia de sinal TL1 e FTTx
 */

import { useEffect } from 'react';
import { detectScreen } from '../../lib/detect';
import { storage } from '../../lib/storage';
import { sgp, clickOrSimulate } from '../../lib/sgp';
import { toast } from '../../lib/toast';
import { SELECTORS } from '../../lib/selectors';
import { playNotificationSound } from '../../lib/notifications';
import { INITIAL_DATA } from '../../lib/constants';
import {
  isOfflineElement,
  getServiceIssue,
  getTextDeep,
  findContractLink,
  isCorrectTab,
} from '../../lib/domHelpers';
import type { MigrationData, StepId } from '../../types/migration';

interface UsePollingLoopProps {
  // Estado de controle
  isMasterEnabled: boolean;
  isEnabled: boolean;
  isReady: boolean;
  isFullyAutomatic: boolean;
  autoConfirm: boolean;
  autoNextInQueue: boolean;
  autoSkipOfflineAndMigrated: boolean;
  disableAutoStartTimer: boolean;
  skipResetOnu: boolean;
  workMode: string;

  // Estado de dados
  data: MigrationData;
  queue: string[];
  queueIndex: number;
  screen: string;

  // Estado de UI (lido)
  currentServiceStatus: string;
  provisionCountdown: number;
  hasSignal: boolean;
  hasTerminalError: boolean;
  hasOpticsData: boolean;
  startMigrationCountdown: number;
  refreshCountdown: number;
  isLinkedContractDetected: boolean;
  isOffline: boolean;
  isMigrated: boolean;
  isSgpLoadingPower: boolean;

  // Setters de UI
  setCurrentServiceStatus: (v: string) => void;
  setProvisionCountdown: (v: number) => void;
  setHasSignal: (v: boolean) => void;
  setHasTerminalError: (v: boolean) => void;
  setHasOpticsData: (v: boolean) => void;
  setStartMigrationCountdown: (v: number) => void;
  setRefreshCountdown: (v: number) => void;
  setIsLinkedContractDetected: (v: boolean) => void;
  setIsOffline: (v: boolean) => void;
  setIsMigrated: (v: boolean) => void;
  setIsSgpLoadingPower: (v: boolean) => void;

  // Refs
  isProcessing: React.MutableRefObject<boolean>;
  vigiaTimer: React.MutableRefObject<number | null>;
  lastHref: React.MutableRefObject<string>;
  lastFinishedUrl: React.MutableRefObject<string | null>;
  lastRedirect: React.MutableRefObject<{ url: string; time: number }>;

  // Handlers de automação
  updateData: (newData: Partial<MigrationData>) => Promise<MigrationData>;
  setData: React.Dispatch<React.SetStateAction<MigrationData>>;
  updateQueueStatus: (id: string, status: string) => Promise<void>;
  getMyQueueId: (data?: MigrationData) => Promise<string | null>;
  handleNextInQueue: () => Promise<void>;
  handleCollectOnu: () => void;
  handleGoToCancel: () => void;
  handleCancel: () => void;
  handleChangeLogin: () => void;
  handleDeauth: () => void;
  handleActivate: () => void;
  handleStartMigration: (bypass?: boolean) => void;
  handleConfirmGathered: () => void;
  handleProvision: () => void;
  handleSearchOnu: () => void;
  handleSetFixedIp: () => void;
}

export function usePollingLoop({
  isMasterEnabled,
  isEnabled,
  isReady,
  isFullyAutomatic,
  autoConfirm,
  autoNextInQueue,
  autoSkipOfflineAndMigrated,
  disableAutoStartTimer,
  skipResetOnu,
  workMode,
  data,
  queue,
  queueIndex,
  screen,
  currentServiceStatus,
  provisionCountdown,
  hasSignal,
  hasTerminalError,
  hasOpticsData,
  startMigrationCountdown,
  refreshCountdown,
  isLinkedContractDetected,
  isOffline,
  isMigrated,
  isSgpLoadingPower,
  setCurrentServiceStatus,
  setProvisionCountdown,
  setHasSignal,
  setHasTerminalError,
  setHasOpticsData,
  setStartMigrationCountdown,
  setRefreshCountdown,
  setIsLinkedContractDetected,
  setIsOffline,
  setIsMigrated,
  setIsSgpLoadingPower,
  isProcessing,
  vigiaTimer,
  lastHref,
  lastFinishedUrl,
  lastRedirect,
  updateData,
  setData,
  updateQueueStatus,
  getMyQueueId,
  handleNextInQueue,
  handleCollectOnu,
  handleGoToCancel,
  handleCancel,
  handleChangeLogin,
  handleDeauth,
  handleActivate,
  handleStartMigration,
  handleConfirmGathered,
  handleProvision,
  handleSearchOnu,
  handleSetFixedIp,
}: UsePollingLoopProps) {

  useEffect(() => {
    const interval = setInterval(async () => {
      // ── Valida contexto da extensão ──────────────────────────────────────
      let contextValid = true;
      try { contextValid = !!(chrome && chrome.runtime && chrome.runtime.id); }
      catch { contextValid = false; }

      if (!contextValid) {
        console.warn('[Polling] Contexto invalidado. Parando automação.');
        clearInterval(interval);
        return;
      }

      if (!isMasterEnabled || !isEnabled || !isReady) return;

      const activeScreen = detectScreen();

      // ── Bloqueio Global: Idle sem tela relevante ─────────────────────────
      if (data.status === 'idle' &&
        activeScreen !== 'origem_servico' &&
        activeScreen !== 'origem_servico_list' &&
        activeScreen !== 'origem_cliente') {
        return;
      }

      const path = window.location.pathname;
      const idInUrl =
        path.match(/\/(?:internet|contrato|servicos|onu|cliente)\/(\d+)\//)?.[1] ||
        path.match(/\/cliente\/(\d+)/)?.[1] ||
        path.match(/\/contrato\/(\d+)/)?.[1];

      // ── Reset de trava ao mudar URL ──────────────────────────────────────
      if (lastHref.current !== window.location.href) {
        lastHref.current = window.location.href;
        console.log('[Polling] URL mudou. Resetando trava de processamento.');
        isProcessing.current = false;
        delete window._login_warned_1;
        delete window._service_issue_warned;
        delete window._status_warned;
        delete window._duplicate_migrated_warned;
        delete window._duplicate_active_warned;
      }

      // ── Detecção de Status do Serviço (Real-time) ────────────────────────
      const statusEl = document.querySelector(SELECTORS.origem.serviceStatus);
      const statusText = statusEl?.textContent?.trim().toLowerCase() || '';
      if (statusText !== currentServiceStatus) setCurrentServiceStatus(statusText);

      // ── Trava de segurança: máx 10 tentativas por etapa ─────────────────
      if ((data.retryCount || 0) >= 10) {
        const blockedTitle = `❌ BLOQUEADO (Loop): ${data.loginOriginal || data.nomeCliente}`;
        if (document.title !== blockedTitle) document.title = blockedTitle;
        return;
      }

      const isOrigem = !window.location.host.includes('53');

      // ── Avança fila de origem quando concluído ───────────────────────────
      const isOriginDone =
        data.status.startsWith('destino_') ||
        (data.completedSteps || []).includes('deauth_onu' as StepId);

      if (isOrigem && isOriginDone && autoNextInQueue && queue && queue.length > 0) {
        if (!isProcessing.current) {
          isProcessing.current = true;
          const oldSearchId = data.searchContractId;
          if (oldSearchId) await updateQueueStatus(oldSearchId, 'concluido .35');

          if (queueIndex < queue.length - 1) {
            toast.success('Origem concluída! Carregando próximo cliente da fila...', 3000);
            await storage.clearMigrationData();
            setData(INITIAL_DATA);
            isProcessing.current = false;
            handleNextInQueue();
          } else {
            toast.success('Pronto! Fila de origem totalmente processada.', 3000);
            await storage.clearMigrationData();
            setData(INITIAL_DATA);
            isProcessing.current = false;
          }
        }
        return;
      }

      // ── Bloqueio de aba incorreta ────────────────────────────────────────
      if (data.status !== 'idle' && data.status !== 'collecting' && !isCorrectTab(data)) return;

      // ── Automação Total: iniciar migração com timer ──────────────────────
      if (isEnabled && isMasterEnabled && isFullyAutomatic &&
        activeScreen === 'origem_servico' && data.status === 'idle' &&
        !isProcessing.current && lastFinishedUrl.current !== window.location.href) {

        const currentLogin = (document.querySelector(SELECTORS.origem.login) as HTMLElement)?.innerText.trim() || '';

        if (currentLogin.endsWith('1')) {
          if (!window._login_warned_1) {
            window._login_warned_1 = true;
            toast.warning("Automação pausada: Login já termina com '1'.", 5000);
          }
          return;
        }

        const checkResult = await storage.isAlreadyMigratedOrActive(currentLogin);
        if (checkResult.migrated) {
          if (!window._duplicate_migrated_warned) {
            window._duplicate_migrated_warned = true;
            toast.warning(`Cliente "${currentLogin}" já consta como MIGRADO no histórico.`, 8000);
            const searchId = await getMyQueueId();
            if (queue && queue.length > 0 && queueIndex < queue.length - 1 && autoSkipOfflineAndMigrated) {
              if (searchId) updateQueueStatus(searchId, 'já migrado (pulo auto)');
              toast.info('Pulando para o próximo da fila...');
              setTimeout(() => handleNextInQueue(), 2000);
            } else if (searchId) {
              updateQueueStatus(searchId, 'já migrado');
            }
          }
          return;
        }
        if (checkResult.active) {
          if (!window._duplicate_active_warned) {
            window._duplicate_active_warned = true;
            toast.warning(`Cliente "${currentLogin}" já está sendo migrado em OUTRA ABA (Tab: ${checkResult.otherTabId}).`, 8000);
          }
          return;
        }

        // Verificação de status offline/migrado no SGP
        const serviceIssue = getServiceIssue(document);
        const stepsCount = (data.completedSteps || []).length;
        if (isOffline !== (serviceIssue === 'offline')) setIsOffline(serviceIssue === 'offline');
        if (isMigrated !== (serviceIssue === 'migrated')) setIsMigrated(serviceIssue === 'migrated');

        if (serviceIssue && data.status === 'idle' && stepsCount === 0) {
          const isServiceMigrated = serviceIssue === 'migrated';
          if (!window._service_issue_warned) {
            window._service_issue_warned = true;
            const errorMsg = isServiceMigrated ? 'Cliente JÁ MIGRADO!' : 'Cliente OFFLINE!';
            const statusStr = isServiceMigrated ? 'já migrado (skipado)' : 'offline (skipado)';
            toast.error(errorMsg, 10000);
            const searchId = await getMyQueueId();
            if (queue && queue.length > 0 && queueIndex < queue.length - 1 && autoSkipOfflineAndMigrated) {
              if (searchId) updateQueueStatus(searchId, statusStr);
              toast.info(isServiceMigrated ? 'Pulando cliente já migrado...' : 'Pulando cliente offline na fila...', 3000);
              setTimeout(() => handleNextInQueue(), 2500);
            } else if (searchId) {
              await updateQueueStatus(searchId, statusStr);
            }
          }
          return;
        }

        // Timer de 2s antes de iniciar automação
        if (disableAutoStartTimer) {
          handleStartMigration(false);
          return;
        }

        if (!window._start_migration_timer_started) {
          window._start_migration_timer_started = Date.now();
          setStartMigrationCountdown(2);
        } else {
          const elapsed = Math.floor((Date.now() - (window._start_migration_timer_started || 0)) / 1000);
          const remaining = Math.max(0, 2 - elapsed);
          if (remaining !== startMigrationCountdown) setStartMigrationCountdown(remaining);
          if (remaining === 0 && !isProcessing.current) {
            delete window._start_migration_timer_started;
            handleStartMigration(false);
          }
        }
      } else {
        if (window._start_migration_timer_started) delete window._start_migration_timer_started;
        if (startMigrationCountdown !== 0) setStartMigrationCountdown(0);
      }

      // ── Auto-enter lista de serviços (.35) ──────────────────────────────
      if (activeScreen === 'origem_servico_list' && !isProcessing.current && workMode === 'migration') {
        const urlParams = new URLSearchParams(window.location.search);
        const shouldAutoEnter = urlParams.get('ext_auto_enter') === 'true';
        const extSearchLogin = urlParams.get('ext_search_login');
        const searchId = urlParams.get('id') || urlParams.get('contrato') || extSearchLogin || data.searchContractId;

        if (shouldAutoEnter || searchId) {
          const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]')) as HTMLElement[];
          const detailLinks = links.filter(l => l.getAttribute('href')?.match(/\/internet\/\d+\//));

          // Nenhum link de serviço encontrado — precisa realizar a busca primeiro
          if (detailLinks.length === 0 && searchId && !window._search_attempted_list) {
            window._search_attempted_list = true;
            if (!isNaN(Number(searchId))) {
              sgp.autoSearchContract(searchId);
            } else {
              sgp.autoSearchLogin(searchId);
            }
            return;
          }

          if (detailLinks.length === 1) {
            const linkHref = detailLinks[0].getAttribute('href') || '';
            const linkMatch = linkHref.match(/\/internet\/(\d+)\//);
            const linkContractId = linkMatch?.[1];

            // Só auto-entra se o resultado bater com o searchId (evita clicar em resultado de busca antiga)
            if (!searchId || (linkContractId && linkContractId === String(searchId))) {
              const row = detailLinks[0].closest('tr');
              const issue = getServiceIssue(row);
              const steps = (data.completedSteps || []).length;
              if (issue && data.status === 'idle' && steps === 0) {
                if (!window._offline_warned_list) {
                  const isMig = issue === 'migrated';
                  window._offline_warned_list = true;
                  const statusStr = isMig ? 'já migrado (skipado)' : 'offline (skipado)';
                  if (searchId) await updateQueueStatus(searchId, statusStr);
                  if (autoSkipOfflineAndMigrated && isFullyAutomatic && queue && queueIndex < queue.length - 1) {
                    toast.info(isMig ? 'Pulando cliente já migrado...' : 'Pulando cliente offline na fila...', 2000);
                    setTimeout(handleNextInQueue, 1500);
                  } else {
                    toast.warning(isMig ? 'Cliente único encontrado, mas já está MIGRADO.' : 'Cliente único encontrado, mas está OFFLINE.');
                  }
                }
              } else {
                isProcessing.current = true;
                detailLinks[0].click();
                return;
              }
            }
          } else if (detailLinks.length > 1 && searchId) {
            const exactMatch = detailLinks.find(l => l.getAttribute('href')?.includes(`/${searchId}/`));
            if (exactMatch) {
              const row = exactMatch.closest('tr');
              const issue = getServiceIssue(row);
              const steps = (data.completedSteps || []).length;
              if (issue && data.status === 'idle' && steps === 0) {
                if (!window._offline_warned_list) {
                  const isMig = issue === 'migrated';
                  window._offline_warned_list = true;
                  const statusStr = isMig ? 'já migrado (skipado)' : 'offline (skipado)';
                  if (searchId) await updateQueueStatus(searchId, statusStr);
                  if (autoSkipOfflineAndMigrated && isFullyAutomatic && queue && queueIndex < queue.length - 1) {
                    toast.info(isMig ? 'Pulando cliente já migrado...' : 'Pulando cliente offline na fila...', 2000);
                    setTimeout(handleNextInQueue, 1500);
                  } else {
                    toast.warning(isMig ? 'Contrato encontrado, mas já está MIGRADO.' : 'Contrato encontrado, mas está OFFLINE.');
                  }
                }
              } else {
                isProcessing.current = true;
                exactMatch.click();
                return;
              }
            }
          }
        }
      }

      // ── Auto-clicar aba Contratos e entrar no contrato (.35) ─────────────
      if (activeScreen === 'origem_cliente' && !isProcessing.current && workMode === 'migration') {
        const urlParams = new URLSearchParams(window.location.search);
        const searchId = urlParams.get('id') || urlParams.get('contrato') || data.searchContractId;

        if (searchId) {
          const tabContratos = document.querySelector('a#contratosdo, a[href="#contratos"]') as HTMLElement;
          if (tabContratos) {
            const li = tabContratos.closest('li');
            const isTabActive = li?.classList.contains('ui-tabs-active') || li?.classList.contains('ui-state-active');

            if (!isTabActive) {
              tabContratos.click();
            } else {
              const rows = Array.from(document.querySelectorAll('#contratos table tbody tr, #contratos tbody tr')) as HTMLElement[];
              const targetRow = rows.find(row => {
                const cells = Array.from(row.querySelectorAll('td'));
                return cells.some(cell => cell.textContent?.trim() === String(searchId));
              });

              if (targetRow) {
                const hasLinkedContract = targetRow.textContent?.includes('Contrato:');
                if (hasLinkedContract) {
                  if (!isLinkedContractDetected) setIsLinkedContractDetected(true);
                  if (!window._linked_warned) {
                    window._linked_warned = true;
                    toast.error('⚠️ ALERTA: Contrato VINCULADO detectado! Verifique antes de prosseguir.', 10000);
                  }
                  return;
                } else if (isLinkedContractDetected) {
                  setIsLinkedContractDetected(false);
                }

                const issue = getServiceIssue(targetRow);
                const steps = (data.completedSteps || []).length;

                if (issue && data.status === 'idle' && steps === 0) {
                  if (!window._offline_warned_list) {
                    const isMig = issue === 'migrated';
                    window._offline_warned_list = true;
                    const statusStr = isMig ? 'já migrado (skipado)' : 'offline (skipado)';
                    if (searchId) await updateQueueStatus(searchId, statusStr);
                    if (autoSkipOfflineAndMigrated && isFullyAutomatic && queue && queueIndex < queue.length - 1) {
                      toast.info(isMig ? 'Pulando cliente já migrado...' : 'Pulando cliente offline na fila...', 2000);
                      setTimeout(handleNextInQueue, 1500);
                    } else {
                      toast.warning(isMig ? 'Contrato encontrado, mas já está MIGRADO no servidor .35.' : 'Contrato encontrado, mas está OFFLINE no servidor .35.');
                    }
                  }
                } else {
                  const link = targetRow.querySelector('a[href*="/admin/servicos/internet/"]') as HTMLElement;
                  if (link) {
                    isProcessing.current = true;
                    link.click();
                    return;
                  }
                }
              }
            }
          } else {
            // Fallback for pages without #contratos tab (e.g. /edit/ pages).
            // Scan the page for any direct link to /admin/servicos/internet/{searchId}/
            const allLinks = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]')) as HTMLElement[];
            const targetLink = allLinks.find(link => {
              const href = link.getAttribute('href') || '';
              const match = href.match(/\/internet\/(\d+)\//);
              return match && match[1] === String(searchId);
            });
            if (targetLink) {
              const parentRow = targetLink.closest('tr, .inline-related, .form-row');
              if (parentRow) {
                const hasLinkedContract = parentRow.textContent?.includes('Contrato:');
                if (hasLinkedContract) {
                  if (!isLinkedContractDetected) setIsLinkedContractDetected(true);
                  if (!window._linked_warned) {
                    window._linked_warned = true;
                    toast.error('⚠️ ALERTA: Contrato VINCULADO detectado! Verifique antes de prosseguir.', 10000);
                  }
                  return;
                } else if (isLinkedContractDetected) {
                  setIsLinkedContractDetected(false);
                }

                const issue = getServiceIssue(parentRow);
                const steps = (data.completedSteps || []).length;

                if (issue && data.status === 'idle' && steps === 0) {
                  if (!window._offline_warned_list) {
                    const isMig = issue === 'migrated';
                    window._offline_warned_list = true;
                    const statusStr = isMig ? 'já migrado (skipado)' : 'offline (skipado)';
                    if (searchId) await updateQueueStatus(searchId, statusStr);
                    if (autoSkipOfflineAndMigrated && isFullyAutomatic && queue && queueIndex < queue.length - 1) {
                      toast.info(isMig ? 'Pulando cliente já migrado...' : 'Pulando cliente offline na fila...', 2000);
                      setTimeout(handleNextInQueue, 1500);
                    } else {
                      toast.warning(isMig ? 'Contrato encontrado, mas já está MIGRADO no servidor .35.' : 'Contrato encontrado, mas está OFFLINE no servidor .35.');
                    }
                  }
                  return;
                }
              }
              isProcessing.current = true;
              targetLink.click();
              return;
            }

          }
        }
      }

      // ── Auto-deteção de Login Alterado (.35) ─────────────────────────────
      if (activeScreen === 'origem_servico' &&
        !(data.completedSteps || []).includes('change_login') &&
        (data.completedSteps || []).includes('cancel_contract')) {
        const currentLoginOnPage = (document.querySelector(SELECTORS.origem.login) as HTMLElement)?.innerText.trim() || '';
        const expectedAlteredLogin = (data.loginOriginal || '') + '1';
        if (currentLoginOnPage === expectedAlteredLogin && expectedAlteredLogin.length > 3) {
          const updatedSteps = Array.from(new Set([...(data.completedSteps || []), 'change_login'])) as StepId[];
          updateData({ completedSteps: updatedSteps, loginAlterado: currentLoginOnPage });
        }
      }

      // ── Auto-deteção de ONU editada (.35) ────────────────────────────────
      if (activeScreen === 'origem_servico' &&
        !(data.completedSteps || []).includes('edit_onu') &&
        (data.completedSteps || []).includes('change_login')) {
        if (data.onuLogin || data.wifiPassword || data.onuPassword) {
          const updatedSteps = Array.from(new Set([...(data.completedSteps || []), 'edit_onu'])) as StepId[];
          updateData({ completedSteps: updatedSteps });
        }
      }

      // ── Capturar IDs de destino (.53) ────────────────────────────────────
      if (window.location.host.includes('53') && idInUrl && isCorrectTab(data)) {
        if (path.includes('/servicos/internet/') && data.servicoIdDestino !== idInUrl) {
          updateData({ servicoIdDestino: idInUrl });
        } else if (path.includes('/contrato/') && data.contratoIdDestino !== idInUrl) {
          updateData({ contratoIdDestino: idInUrl });
        }
      }

      // ── Cancelamento automático (.35) ────────────────────────────────────
      if (isEnabled && isMasterEnabled && activeScreen === 'origem_servico' &&
        (data.status === 'confirming' || data.status === 'origem_cancelando') &&
        !(data.completedSteps || []).includes('cancel_contract')) {
        if (!isProcessing.current) {
          isProcessing.current = true;
          handleGoToCancel();
          setTimeout(() => { isProcessing.current = false; }, 3000);
        }
      }

      // ── Capturar ID destino no serviço (.53) ─────────────────────────────
      if (activeScreen === 'destino_servico' && !data.servicoIdDestino) {
        const id = window.location.pathname.match(/\/internet\/(\d+)\//)?.[1];
        if (id && isCorrectTab(data)) updateData({ servicoIdDestino: id });
      }

      // ── Coleta de dados FTTx (.35 collecting) ────────────────────────────
      if (activeScreen === 'origem_servico' && data.status === 'collecting') {
        if (!data.oltNome || !data.serial || !data.ponLabel) {
          const tab = (Array.from(document.querySelectorAll('a.ui-tabs-anchor')) as HTMLElement[]).find(
            el => el.textContent?.includes('FTTx Detalhes') || el.innerText.includes('FTTx Detalhes')
          );
          if (tab) {
            const li = tab.closest('li');
            const isActive = li && (
              li.classList.contains('ui-tabs-active') || li.classList.contains('ui-state-active') ||
              tab.getAttribute('aria-selected') === 'true' || li.getAttribute('aria-selected') === 'true'
            );
            if (isEnabled && isMasterEnabled && !isActive) {
              tab.click();
            } else {
              const extraData = sgp.parseFttxDetails();
              if (extraData.oltNome || extraData.serial) updateData(extraData);
            }
          } else {
            const extraData = sgp.parseFttxDetails();
            if (extraData.oltNome || extraData.serial) updateData(extraData);
          }
        }
      }

      // ── Coleta de ONU na tela de edição (.35) ────────────────────────────
      if (activeScreen === 'origem_onu_edit' && !(data.completedSteps || []).includes('edit_onu')) {
        handleCollectOnu();
        clearInterval(interval);
      }

      // ── Cancelamento de contrato (.35) ───────────────────────────────────
      if (activeScreen === 'origem_contrato_cancel' &&
        (data.status === 'confirming' || data.status === 'origem_cancelando')) {
        const isAlreadyCancelled = (data.completedSteps || []).includes('cancel_contract');
        const bodyLow = document.body.innerText.toLowerCase();
        const hasFidelidade = bodyLow.includes('fidelidade') || bodyLow.includes('plano de conta') || bodyLow.includes('multa');
        if (!isAlreadyCancelled || hasFidelidade) handleCancel();
      }

      // ── Troca de login (.35) ─────────────────────────────────────────────
      if (activeScreen === 'origem_login_change' &&
        (data.status === 'confirming' || data.status === 'origem_login' || data.status === 'origem_cancelando') &&
        !(data.completedSteps || []).includes('change_login')) {
        handleChangeLogin();
      }

      // ── FTTx pós-login-change: descadastro/edição ONU (.35) ──────────────
      if (activeScreen === 'origem_servico' &&
        (data.completedSteps || []).includes('change_login') &&
        !(data.completedSteps || []).includes('deauth_onu')) {

        if (!data.session_disconnected) {
          updateData({ session_disconnected: true });
          return;
        }

        const fttxTab = Array.from(document.querySelectorAll('a.ui-tabs-anchor')).find(
          el => el.textContent?.includes('FTTx Detalhes')
        ) as HTMLElement;

        if (fttxTab) {
          const li = fttxTab.closest('li');
          const isInactive = li && !li.classList.contains('ui-tabs-active') && li.getAttribute('aria-selected') !== 'true';
          if (isInactive) {
            fttxTab.click();
          } else {
            const isFttxLoaded = document.querySelector(SELECTORS.origem.btnEditOnu) || document.querySelector(SELECTORS.origemOnu.btnDeauth);
            if (isFttxLoaded && !isProcessing.current) {
              const needsEditOnu = !(data.serial && (
                data.serial.trim().toUpperCase().startsWith('FHTT') ||
                data.serial.trim().toUpperCase().startsWith('NBEL')
              ));
              if (isEnabled && isMasterEnabled && !(data.completedSteps || []).includes('edit_onu') && needsEditOnu) {
                if (data.status !== 'origem_editando_onu' && isFullyAutomatic) {
                  isProcessing.current = true;
                  updateData({ status: 'origem_editando_onu' }).then(() => sgp.goToEditOnu());
                }
              } else if (isEnabled && isMasterEnabled && !(data.completedSteps || []).includes('deauth_onu')) {
                if (data.status !== 'origem_descadastrando' && isFullyAutomatic) handleDeauth();
              }
            }
          }
        }
      }

      // ── Auto-correção: .53 com status de origem ──────────────────────────
      if (window.location.host.includes('53') && data.status === 'origem_descadastrando') {
        updateData({ status: 'destino_ready' });
      }

      // ── Marcar "encontrar cliente" no destino ─────────────────────────────
      if (data.status?.startsWith('destino_') &&
        (activeScreen === 'destino_servico' || activeScreen === 'destino_cliente' || activeScreen === 'destino_cliente_list') &&
        !(data.completedSteps || []).includes('find_client_destino')) {
        updateData({ completedSteps: Array.from(new Set([...(data.completedSteps || []), 'find_client_destino'])) as StepId[] });
      }

      // ── Ativação do cliente no destino (.53) ─────────────────────────────
      if (data.status?.startsWith('destino_') &&
        (activeScreen === 'destino_servico' || activeScreen === 'destino_servico_info' || activeScreen === 'destino_cliente' || activeScreen === 'destino_cliente_list') &&
        (data.completedSteps || []).includes('find_client_destino') &&
        !(data.completedSteps || []).includes('activate_client')) {

        if (isEnabled && isMasterEnabled &&
          (activeScreen === 'destino_cliente' || activeScreen === 'destino_cliente_list') &&
          !isProcessing.current) {
          const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"], a[href*="/admin/contrato/"]')) as HTMLElement[];
          const targetLink = findContractLink(links, data);
          if (targetLink) {
            isProcessing.current = true;
            targetLink.click();
            return;
          }
        }

        if (activeScreen === 'destino_servico' || activeScreen === 'destino_servico_info') {
          const statusTxt = currentServiceStatus;
          if (statusTxt === 'inativo' || statusTxt === 'desativado') {
            if (!window._status_warned) {
              window._status_warned = true;
              toast.warning('⚠️ Atenção: Cliente INATIVO no destino. É necessário ativar antes de provisionar.');
            }
            if (isFullyAutomatic && !isProcessing.current && !(data.completedSteps || []).includes('activate_client')) {
              const btn = document.querySelector('a[href*="/status/add/"]') as HTMLElement;
              if (btn) {
                const contractMatch = btn.getAttribute('href')?.match(/\/contrato\/(\d+)\//);
                const contratoId = contractMatch ? contractMatch[1] : '';
                updateData({ contratoIdDestino: contratoId }).then(() => btn.click());
              }
            }
            return;
          }

          const btn = document.querySelector('a[href*="/status/add/"]') ||
            Array.from(document.querySelectorAll('a.button.green, a.button')).find(el => el.textContent?.includes('Status'));
          if (isEnabled && isMasterEnabled && btn && !isProcessing.current && isFullyAutomatic) {
            isProcessing.current = true;
            const contractMatch = btn.getAttribute('href')?.match(/\/contrato\/(\d+)\//);
            const contratoId = contractMatch ? contractMatch[1] : '';
            updateData({ status: 'destino_ativando', ...(contratoId ? { contratoIdDestino: contratoId } : {}) }).then(async () => {
              await clickOrSimulate(btn as HTMLElement, 'Iniciar Ativação', "a[href*='/status/add/']", isMasterEnabled);
            });
          }
        }
      }

      // ── Auto-ativação tela status_add (.53) ──────────────────────────────
      if (isEnabled && isMasterEnabled && activeScreen === 'destino_status_add' &&
        !(data.completedSteps || []).includes('activate_client') && !isProcessing.current) {
        handleActivate();
      }

      // ── Timer tela de provisionamento (.53) ──────────────────────────────
      if (activeScreen === 'destino_auth_onu') {
        if (!window._provision_timer_started) {
          window._provision_timer_started = Date.now();
          setProvisionCountdown(5);
        } else {
          const elapsed = Math.floor((Date.now() - (window._provision_timer_started || 0)) / 1000);
          const remaining = Math.max(0, 5 - elapsed);
          if (remaining !== provisionCountdown) setProvisionCountdown(remaining);
        }

        if (isEnabled && isMasterEnabled && !isProcessing.current &&
          !(data.completedSteps || []).includes('auth_onu') && !window._auth_fill_triggered) {
          window._auth_fill_triggered = true;
          if (isFullyAutomatic) {
            handleProvision();
          } else {
            isProcessing.current = true;
            sgp.fillAuthOnu(data, false).finally(() => { isProcessing.current = false; });
          }
        }
      } else {
        delete window._provision_timer_started;
        delete window._auth_fill_triggered;
        if (provisionCountdown !== 0) setProvisionCountdown(0);
      }

      // ── Monitor de potência TL1 / FTTx (.53) ─────────────────────────────
      if (activeScreen === 'destino_onu_tl1' || activeScreen === 'destino_fttx') {
        let deepText = getTextDeep(document.body);
        try {
          document.querySelectorAll('iframe').forEach(f => {
            try {
              const doc = f.contentDocument || f.contentWindow?.document;
              if (doc) deepText += ' ' + getTextDeep(doc.body);
            } catch { /* cross-origin */ }
          });
        } catch { /* ignorar */ }

        const lowText = deepText.toLowerCase();
        const tl1Done = (data.completedSteps || []).includes('tl1');

        const hasOpticsData_val = deepText.includes('optics table') || deepText.includes('rx-signal-level') ||
          deepText.includes('optics count') || deepText.includes('operational-data table') ||
          deepText.includes('ont-olt-distance') || deepText.includes('COMPLD');

        const hasTerminalError_local = lowText.includes('deny') || lowText.includes('sarb') ||
          lowText.includes('plna') || lowText.includes('ipms') || lowText.includes('sares') ||
          lowText.includes('eof') || lowText.includes('falha');

        const hasValidSignal = hasOpticsData_val && !hasTerminalError_local &&
          !lowText.includes('unknown-onu') && !lowText.includes('invalid-port') &&
          !lowText.includes('invalid onu') && !lowText.includes('loss-of-signal: yes') &&
          !lowText.includes('fiber-loss') && !lowText.includes('unknown') &&
          !lowText.includes('invalid') && !lowText.includes('-40.00');

        if (hasSignal !== hasValidSignal) setHasSignal(hasValidSignal);
        if (hasTerminalError !== hasTerminalError_local) setHasTerminalError(hasTerminalError_local);
        if (hasOpticsData !== hasOpticsData_val) setHasOpticsData(hasOpticsData_val);

        // Cronômetro de refresh (15s) na tela FTTx
        if ((activeScreen === 'destino_fttx' || activeScreen === 'destino_onu_tl1') && !hasValidSignal && !tl1Done) {
          if (!window._fttx_timer_started) {
            window._fttx_timer_started = Date.now();
            setRefreshCountdown(15);
          } else {
            const elapsed = Math.floor((Date.now() - (window._fttx_timer_started || 0)) / 1000);
            const remaining = Math.max(0, 15 - elapsed);
            if (refreshCountdown !== remaining) setRefreshCountdown(remaining);
          }
        } else {
          delete window._fttx_timer_started;
          if (refreshCountdown !== 0) setRefreshCountdown(0);
        }

        if (isSgpLoadingPower) setIsSgpLoadingPower(false);

        // Terminal TL1 concluído
        if (activeScreen === 'destino_onu_tl1' && hasOpticsData_val && !tl1Done && !isProcessing.current) {
          const newSteps = Array.from(new Set([...(data.completedSteps || []), 'tl1'])) as StepId[];
          updateData({ completedSteps: newSteps });
          if (isFullyAutomatic) {
            isProcessing.current = true;
            const serviceId = data.servicoIdDestino;
            if (serviceId) window.location.href = `http://201.158.20.53:8000/admin/servicos/internet/${serviceId}/?tab=1`;
            else if (document.referrer) window.location.href = document.referrer;
            else window.history.back();
          }
        }

        // Vigia FTTx — Alcatel espera sinal 15s
        if (activeScreen === 'destino_fttx' && !tl1Done && (data.completedSteps || []).includes('auth_onu')) {
          if (hasValidSignal) {
            if (vigiaTimer.current) {
              clearTimeout(vigiaTimer.current);
              vigiaTimer.current = null;
              isProcessing.current = false;
            }
            if (!(data.completedSteps || []).includes('check_signal')) {
              const newSteps = Array.from(new Set([...(data.completedSteps || []), 'check_signal'])) as StepId[];
              await updateData({ completedSteps: newSteps });
              toast.success('Fibra detectada com sinal adequado!');
            }
            if (isFullyAutomatic) {
              const serial = (data.serial || '').trim().toUpperCase();
              if (serial.startsWith('FHTT')) {
                if (skipResetOnu) {
                  updateData({ completedSteps: Array.from(new Set([...(data.completedSteps || []), 'tl1'])) as StepId[] });
                } else {
                  const resetBtn = document.querySelector(SELECTORS.resetOnu.btnReset) as HTMLElement;
                  if (resetBtn && !isProcessing.current) {
                    isProcessing.current = true;
                    resetBtn.setAttribute('target', '_self');
                    resetBtn.click();
                  } else if (!resetBtn) {
                    updateData({ completedSteps: Array.from(new Set([...(data.completedSteps || []), 'tl1'])) as StepId[] });
                  }
                }
              } else if (serial.startsWith('NBEL')) {
                updateData({ completedSteps: Array.from(new Set([...(data.completedSteps || []), 'tl1'])) as StepId[] });
              } else if (!isProcessing.current) {
                const tl1Btn = document.querySelector('a[href*="/tl1/cmd/"]') as HTMLElement;
                if (tl1Btn) {
                  isProcessing.current = true;
                  tl1Btn.setAttribute('target', '_self');
                  tl1Btn.click();
                }
              }
            }
          } else if (isEnabled && isMasterEnabled && isFullyAutomatic && !isProcessing.current) {
            const serial = (data.serial || '').trim().toUpperCase();
            if (serial.startsWith('ALCL')) {
              isProcessing.current = true;
              vigiaTimer.current = setTimeout(async () => {
                if (window.location.href.includes('53')) {
                  await updateData({ retryCount: (data.retryCount || 0) + 1 });
                  window.location.reload();
                } else {
                  isProcessing.current = false;
                  vigiaTimer.current = null;
                }
              }, 15000) as unknown as number;
            } else if (serial.startsWith('FHTT')) {
              if (skipResetOnu) {
                updateData({ completedSteps: Array.from(new Set([...(data.completedSteps || []), 'tl1'])) as StepId[] });
              } else {
                const resetBtn = document.querySelector(SELECTORS.resetOnu.btnReset) as HTMLElement;
                if (resetBtn && !isProcessing.current) {
                  isProcessing.current = true;
                  resetBtn.setAttribute('target', '_self');
                  resetBtn.click();
                }
              }
            } else {
              updateData({ completedSteps: Array.from(new Set([...(data.completedSteps || []), 'tl1'])) as StepId[] });
            }
          }
        }

        // Vigia Terminal TL1 — erros e timeout
        if (isEnabled && isMasterEnabled && activeScreen === 'destino_onu_tl1' && isFullyAutomatic && !isProcessing.current) {
          if (hasTerminalError_local) {
            const isNokiaAlto = data.oltNome === 'OLT NOKIA ALTO - 192.168.140.10';
            const retryTime = isNokiaAlto ? 30000 : 10000;
            isProcessing.current = true;
            setTimeout(async () => {
              await updateData({ retryCount: (data.retryCount || 0) + 1 });
              window.location.reload();
            }, retryTime);
          } else if (!hasOpticsData_val) {
            if (!window._tl1_wait_started) {
              window._tl1_wait_started = Date.now();
            } else if (Date.now() - (window._tl1_wait_started || 0) > 30000) {
              isProcessing.current = true;
              window.location.reload();
            }
          } else {
            delete window._tl1_wait_started;
          }
        }
      }

      // ── Verificação de status online (.53) ───────────────────────────────
      const isOnuAuthDone = (data.completedSteps || []).includes('auth_onu');
      const serialNorm = (data.serial || '').trim().toUpperCase();
      const isAlcatel = serialNorm.startsWith('ALCL');
      const isFHTT = serialNorm.startsWith('FHTT');
      const isTl1Concluded = (data.completedSteps || []).includes('tl1') || (!isAlcatel && (!isFHTT || skipResetOnu));

      if (isOnuAuthDone && !(data.completedSteps || []).includes('tl1') && (!isAlcatel && (!isFHTT || skipResetOnu))) {
        updateData({ completedSteps: Array.from(new Set([...(data.completedSteps || []), 'tl1'])) as StepId[] });
      }

      if ((activeScreen === 'destino_servico' || activeScreen === 'destino_servico_info' || activeScreen === 'destino_fttx') &&
        isOnuAuthDone && isTl1Concluded && !(data.completedSteps || []).includes('check_online')) {

        const statusConn = document.getElementById('statusconn');
        const onlineH1 = statusConn?.querySelector('h1');

        if (onlineH1 && onlineH1.innerText.toLowerCase().includes('online')) {
          const newSteps = Array.from(new Set([...(data.completedSteps || []), 'check_online'])) as StepId[];
          await updateData({ completedSteps: newSteps, status: 'done' });
          toast.success('✨ CLIENTE ONLINE! Parte do destino concluída.', 10000);
          if (vigiaTimer.current) { clearTimeout(vigiaTimer.current); vigiaTimer.current = null; }
        } else if (isEnabled && isMasterEnabled && activeScreen === 'destino_servico_info') {
          if (!data.checkOnlineStartTime) updateData({ checkOnlineStartTime: Date.now() });
          if (!isProcessing.current && !vigiaTimer.current) {
            isProcessing.current = true;
            vigiaTimer.current = setTimeout(async () => {
              const latestSteps = (await storage.getMigrationData())?.completedSteps || [];
              if (latestSteps.includes('check_online')) {
                vigiaTimer.current = null;
                isProcessing.current = false;
                return;
              }
              await updateData({ retryCount: (data.retryCount || 0) + 1 });
              window.location.reload();
            }, 15000) as unknown as number;
          }
        } else if (isEnabled && isMasterEnabled && !isProcessing.current &&
          (activeScreen === 'destino_servico' || activeScreen === 'destino_fttx')) {
          let targetUrl = '';
          if (data.servicoIdDestino) {
            targetUrl = `http://201.158.20.53:8000/admin/servicos/internet/${data.servicoIdDestino}/?tab=1`;
          } else {
            const baseUrl = window.location.href.split('?')[0];
            targetUrl = baseUrl + (baseUrl.endsWith('/') ? '?tab=1' : '/?tab=1');
          }
          if (targetUrl && (lastRedirect.current.url !== targetUrl || Date.now() - lastRedirect.current.time > 5000)) {
            isProcessing.current = true;
            lastRedirect.current = { url: targetUrl, time: Date.now() };
            updateData({ checkOnlineStartTime: Date.now() });
            window.location.href = targetUrl;
          }
        }
      }

      // ── Auto-retornar ao contrato pós-cancelamento (.35) ─────────────────
      if (isEnabled && isMasterEnabled && activeScreen === 'origem_cliente' &&
        (data.completedSteps || []).includes('cancel_contract') &&
        !(data.completedSteps || []).includes('change_login') && data.loginOriginal) {
        const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]')) as HTMLElement[];
        const targetLink = findContractLink(links, data);
        if (targetLink) {
          const href = targetLink.getAttribute('href');
          if (href) {
            window.location.href = href + (href.endsWith('/') ? 'login/change/' : '/login/change/');
            clearInterval(interval);
          }
        }
      }

      // ── Auto-retornar ao contrato pós-change-login (.35) ─────────────────
      if (isEnabled && isMasterEnabled && activeScreen === 'origem_cliente' &&
        (data.completedSteps || []).includes('change_login') &&
        !(data.completedSteps || []).includes('deauth_onu') && data.loginOriginal) {
        const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]')) as HTMLElement[];
        const targetLink = findContractLink(links, data);
        if (targetLink) {
          const href = targetLink.getAttribute('href');
          if (href) { window.location.href = href; clearInterval(interval); }
        }
      }

      // ── Auto-ativação repetida em destino_status_add ─────────────────────
      if (isEnabled && isMasterEnabled && activeScreen === 'destino_status_add' && data.status === 'destino_ativando') {
        handleActivate();
        clearInterval(interval);
      }

      // ── Título dinâmico da aba ────────────────────────────────────────────
      if (data.status !== 'idle') {
        const isDone = (data.completedSteps || []).includes('check_online');
        const isBlocked = (data.retryCount || 0) >= 10;
        let prefix = isDone ? '✅ CONCLUÍDO' : (isBlocked ? '❌ BLOQUEADO' : '⏳ MIGRANDO');
        if (!isDone && data.checkOnlineStartTime) {
          const elapsed = (Date.now() - data.checkOnlineStartTime) / 1000;
          if (elapsed > 180) prefix = '⚠️ ALERTA (3min+)';
        }
        const targetTitle = `${prefix}: ${data.loginOriginal || data.nomeCliente || '...'}`;
        if (document.title !== targetTitle) document.title = targetTitle;
      }

      // ── Identificação de cliente no destino com validação de identidade ───
      const isDentroDoServico = activeScreen === 'destino_servico' || activeScreen === 'destino_servico_info' || activeScreen === 'destino_fttx';
      if (isDentroDoServico) {
        const pathSegments = window.location.pathname.split('/');
        const internetIdx = pathSegments.indexOf('internet');
        const serviceIdDestino = internetIdx !== -1 ? pathSegments[internetIdx + 1] : '';
        const pageText = document.body.innerText.toLowerCase();
        const searchOrig = (data.loginOriginal || '').toLowerCase();
        const searchName = (data.nomeCliente || '').toLowerCase();
        const isCorrectClient = (searchOrig && pageText.includes(searchOrig)) ||
          (searchName && searchName.length > 5 && pageText.includes(searchName));

        if (isCorrectClient) {
          if (serviceIdDestino && data.servicoIdDestino !== serviceIdDestino) updateData({ servicoIdDestino: serviceIdDestino });
          if (!(data.completedSteps || []).includes('find_client_destino')) {
            updateData({ completedSteps: Array.from(new Set([...(data.completedSteps || []), 'find_client_destino'])) as StepId[], servicoIdDestino: serviceIdDestino });
          }
          if (activeScreen === 'destino_servico' && !(data.completedSteps || []).includes('activate_client')) {
            const statusEl = document.querySelector(SELECTORS.origem.serviceStatus);
            const st = statusEl?.textContent?.trim().toLowerCase() || '';
            if (st.includes('ativo') || st.includes('uso')) {
              updateData({ status: 'destino_ready', completedSteps: Array.from(new Set([...data.completedSteps, 'activate_client'])) as StepId[] });
            }
          }
          // Fallback ativação
          if (isFullyAutomatic && data.status === 'destino_ready' && activeScreen === 'destino_servico' &&
            !(data.completedSteps || []).includes('activate_client') && !isProcessing.current) {
            const btn = document.querySelector('a[href*="/status/add/"]') ||
              Array.from(document.querySelectorAll('a.button.green, a.button')).find(el => el.textContent?.includes('Status'));
            if (btn) {
              try {
                isProcessing.current = true;
                const cMatch = btn.getAttribute('href')?.match(/\/contrato\/(\d+)\//);
                const contratoId = cMatch ? cMatch[1] : '';
                updateData({ status: 'destino_ativando', ...(contratoId ? { contratoIdDestino: contratoId } : {}) }).then(async () => {
                  await clickOrSimulate(btn as HTMLElement, 'Iniciar Ativação (fallback)', "a[href*='/status/add/']", isMasterEnabled);
                });
              } catch (e) {
                console.error('[Polling] Fallback de ativação falhou:', e);
                isProcessing.current = false;
              }
            }
          }
        }
      }

      // ── Alerta sonoro: offline na origem (.35 collecting) ────────────────
      if (isEnabled && isMasterEnabled && activeScreen === 'origem_servico' && data.status === 'collecting') {
        const isOfflineLocal = isOfflineElement(document);
        if (isOfflineLocal && !window._offline_alert_played) {
          window._offline_alert_played = true;
          playNotificationSound('alert');
        }
      }

      // ── Buscar cliente na lista do destino (.53) ─────────────────────────
      if ((activeScreen === 'destino_cliente_list' || activeScreen === 'destino_cliente') && data.loginOriginal) {
        if (!isProcessing.current && !(data.completedSteps || []).includes('auth_onu')) {
          const linkSelectors = [
            'a[href*="/admin/servicos/internet/"]', 'a[href*="/admin/servicos/internet/detail/"]',
            'a[href*="/admin/contrato/"]', 'a[href*="/admin/cadastro/contrato/"]',
            'a[href*="/admin/cliente/"]', 'a[href*="/admin/cadastro/cliente/"]',
          ];
          const seenHrefs = new Set<string>();
          const allLinks: HTMLElement[] = [];
          for (const sel of linkSelectors) {
            (Array.from(document.querySelectorAll(sel)) as HTMLElement[]).forEach(l => allLinks.push(l));
          }
          const links = allLinks.filter(link => {
            const href = link.getAttribute('href');
            if (!href || seenHrefs.has(href)) return false;
            if (href.includes('/status/add/') || href.includes('/change/') || href.includes('/delete/') || href.includes('/deauth/')) return false;
            seenHrefs.add(href);
            return true;
          });

          const targetLink = findContractLink(links, data);
          if (targetLink) {
            isProcessing.current = true;
            const href = targetLink.getAttribute('href');
            if (href && !href.startsWith('javascript:')) {
              window.location.href = href;
            } else {
              const selector = targetLink.id ? `#${targetLink.id}` : 'a[href*="/admin/servicos/internet/"]';
              sgp.clickInMainWorld(targetLink, selector);
            }
          }
        }
      }

      // ── Provisionamento: seleção de OLT e busca de ONU (.53) ────────────
      if ((activeScreen === 'destino_servico' || activeScreen === 'destino_servico_info') &&
        (data.completedSteps || []).includes('activate_client') &&
        !(data.completedSteps || []).includes('auth_onu')) {

        const select = document.querySelector(SELECTORS.destino.oltSelect) as HTMLSelectElement;
        const ajaxIndicator = document.querySelector('#ajax-indicator');
        const isAjaxLoading = ajaxIndicator && (ajaxIndicator as HTMLElement).style.display !== 'none';

        if (select && data.oltNome && !isAjaxLoading && !isProcessing.current) {
          const selectedText = (select.options[select.selectedIndex]?.text || '').toUpperCase();
          const targetText = (data.oltNome || '').toUpperCase().trim();
          if (!selectedText.includes(targetText)) {
            if (isFullyAutomatic) {
              isProcessing.current = true;
              sgp.autoSelectUnauthOnu(data).then(() => { isProcessing.current = false; });
            }
          } else {
            const table = document.querySelector(SELECTORS.destino.unauthTable);
            if (table && isFullyAutomatic) {
              isProcessing.current = true;
              sgp.searchAndClickOnu(data.serial).then(() => {
                setTimeout(() => { isProcessing.current = false; }, 4000);
              });
            }
          }
        }
      }

      // ── Status "pendente" — forçar refresh (.35) ─────────────────────────
      if (activeScreen === 'origem_servico' &&
        (data.completedSteps || []).includes('change_login') &&
        !(data.completedSteps || []).includes('deauth_onu')) {
        const stEl = document.querySelector(SELECTORS.origem.serviceStatus);
        if (stEl?.textContent?.trim().toLowerCase() === 'pendente') {
          if (!window._pending_refresh_set) {
            window._pending_refresh_set = true;
            toast.info('Serviço está PENDENTE. Atualizando página em 4s para sincronizar...', 4000);
            setTimeout(() => window.location.reload(), 4000);
          }
        }
      }

      // ── Auto-Confirmação ─────────────────────────────────────────────────
      if (autoConfirm && !isProcessing.current && data.status !== 'idle') {
        if (screen === 'origem_servico' && data.status === 'collecting') {
          if (!window._auto_confirm_timer) {
            window._auto_confirm_timer = true;
            toast.info('Auto-Confirmando dados em 3s...', 3000);
            setTimeout(() => { delete window._auto_confirm_timer; handleConfirmGathered(); }, 3000);
          }
        } else if (screen === 'destino_auth_onu' && provisionCountdown === 0 && !(data.completedSteps || []).includes('auth_onu')) {
          const btn = document.querySelector(SELECTORS.destinoAuth.btnCadastrar) as HTMLElement;
          if (btn) {
            const completed = Array.from(new Set([...(data.completedSteps || []), 'auth_onu'])) as StepId[];
            updateData({ completedSteps: completed, status: 'destino_provisionando' });
            await clickOrSimulate(btn, 'Confirmar Cadastro', SELECTORS.destinoAuth.btnCadastrar);
          }
        } else if (screen === 'destino_ip_add' && data.ip &&
          (data.completedSteps || []).includes('activate_client') &&
          !(data.completedSteps || []).includes('set_fixed_ip')) {
          handleSetFixedIp();
        } else if ((screen === 'destino_servico' || screen === 'destino_ip_add' || screen === 'destino_servico_info') &&
          (data.completedSteps || []).includes('activate_client') &&
          (!data.ip || (data.completedSteps || []).includes('set_fixed_ip')) &&
          !(data.completedSteps || []).includes('auth_onu')) {
          handleSearchOnu();
        } else if ((screen === 'destino_servico' || screen === 'destino_ip_add' || screen === 'destino_servico_info') &&
          !(data.completedSteps || []).includes('activate_client')) {
          const btn = document.querySelector('a[href*="/status/add/"]') as HTMLElement;
          if (btn) await clickOrSimulate(btn, 'Navegar para Ativação', 'a[href*="/status/add/"]');
        } else if (screen === 'destino_status_add' && !(data.completedSteps || []).includes('activate_client')) {
          handleActivate();
        }
      }

    }, 500);

    return () => clearInterval(interval);
  }, [
    autoConfirm, autoNextInQueue, autoSkipOfflineAndMigrated, currentServiceStatus,
    data, disableAutoStartTimer, getMyQueueId, handleActivate, handleCancel, handleChangeLogin,
    handleCollectOnu, handleConfirmGathered, handleDeauth, handleGoToCancel, handleNextInQueue,
    handleProvision, handleSearchOnu, handleSetFixedIp, handleStartMigration,
    hasOpticsData, hasSignal, hasTerminalError, isEnabled, isFullyAutomatic,
    isLinkedContractDetected, isMasterEnabled, isMigrated, isOffline, isReady,
    isSgpLoadingPower, provisionCountdown, queue, queueIndex, refreshCountdown,
    screen, skipResetOnu, startMigrationCountdown, updateData, updateQueueStatus, workMode,
    lastFinishedUrl, lastHref, lastRedirect, vigiaTimer, isProcessing,
    setCurrentServiceStatus, setData, setHasOpticsData, setHasSignal, setHasTerminalError,
    setIsLinkedContractDetected, setIsMigrated, setIsOffline, setIsSgpLoadingPower,
    setProvisionCountdown, setRefreshCountdown, setStartMigrationCountdown,
  ]);
}
