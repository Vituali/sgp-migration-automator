/**
 * 📦 NEXUS SGP - MÓDULO DE COMODATO (ComodatoModule.tsx)
 *
 * Componente modular que atende às operações e automações do fluxo de
 * comodato de equipamentos e lançamento de saídas no estoque do SGP.
 *
 * PROPÓSITO DO MÓDULO:
 * - Simplificar o preenchimento de termos de comodato de roteadores e ONUs.
 * - Suporta as marcas e combinações homologadas: ALCL 5, ALCL 6, NBEL, Fiberhome e TP-Link/Huawei.
 * - Integra a fila global para permitir comodato sequencial em lote.
 *
 * GUIA DE MANUTENÇÃO:
 * - Novos equipamentos homologados devem ser cadastrados na constante `options` abaixo.
 * - Toda a automação de preenchimento dos formulários do SGP (.35/.53) e coleta de serial do estoque
 *   está orquestrada sob o hook customizado `./hooks/useComodato`.
 */

import React from "react";
import { ContractSearch, SharedQueuePanel } from "../../content/components";
import { Icon } from "../../lib/Icon";
import { setQueueIndexToContract } from "../../lib/queueUtils";
import { sgp } from "../../lib/sgp";
import { storage } from "../../lib/storage";
import { toast } from "../../lib/toast";
import type { MigrationData } from "../../types/migration";
import { clearComodatoSessionKeys } from "./automation/comodatoDomUtils";
import { CollectedClientCard } from "./components/CollectedClientCard";
import { ComodatoActionOverlay } from "./components/ComodatoActionOverlay";
import { ComodatoProcessActions } from "./components/ComodatoProcessActions";
import { EquipmentSelector } from "./components/EquipmentSelector";
import { useComodato } from "./hooks/useComodato";

interface ComodatoModuleProps {
  data: MigrationData;
  setWorkMode: (mode: "menu" | "migration" | "comodato") => void;
  screen: string;
  queue: string[];
  queueIndex: number;
  queueStatuses: Record<string, string>;
  queueTabAssignments: Record<number, string>;
  showQueueStatus: boolean;
  setShowQueueStatus: (val: boolean) => void;
  setShowQueueModal: (show: boolean) => void;
  handleNextInQueue: () => void;
  handleClearQueue: () => void;
  handleReset: () => void;
  updateQueueStatus: (id: string, status: string) => Promise<void>;
}

const options = [
  { id: "alcl_5", label: "ALCL 5" },
  { id: "alcl_6", label: "ALCL 6" },
  { id: "nbel", label: "NBEL" },
  {
    id: "fiberhome_roteador",
    label: "FIBERHOME + Próprio",
  },
  { id: "fiberhome_tplink", label: "FIBERHOME + TP-Link" },
  { id: "fiberhome_huawei", label: "FIBERHOME + Huawei" },
];

export const ComodatoModule: React.FC<ComodatoModuleProps> = ({ data, setWorkMode, screen, queue, queueIndex, queueStatuses, queueTabAssignments, showQueueStatus, setShowQueueStatus, setShowQueueModal, handleNextInQueue, handleClearQueue, handleReset, updateQueueStatus }) => {
  const { selectedOption, collectedData, comodatoCheckStatus, handleSelectOption, handleStartComodato, handleLancamentoSaida, handleFillComodato, handleSaveComodato, handleFinishComodato, suggestedEquipment, handleFindSuggestion, isSearchingSuggestion, uiSettings } = useComodato(
    data,
    screen,
    updateQueueStatus
  );

  const selectedLabel = options.find((o) => o.id === selectedOption)?.label || "Equipamento";
  const isDestino = window.location.host.includes("53");
  const hasCollected = !!(collectedData?.contratoIdOrigem || collectedData?.loginOriginal);
  const activeContractId = collectedData?.searchContractId || collectedData?.contratoIdOrigem;
  const isAlreadyConcluido = activeContractId && queueStatuses ? queueStatuses[activeContractId] === "concluido" || queueStatuses[activeContractId] === "já lançado" || queueStatuses[activeContractId] === "concluido full" : false;

  const hasScheduledSkipRef = React.useRef<string | null>(null);
  const pollTimerRef = React.useRef<ReturnType<typeof setInterval> | null>(null);

  const executeSkip = React.useCallback(
    async (nextContractId: string) => {
      if (!activeContractId) return;
      hasScheduledSkipRef.current = activeContractId;
      toast.warning(`Contrato ${activeContractId} concluído/lançado! Carregando próximo da fila: ${nextContractId}...`, 3000);
      clearComodatoSessionKeys(activeContractId);
      sessionStorage.setItem("sgp_search_in_progress", "true");
      if (activeContractId) await storage.removeBackup(activeContractId);
      await storage.clearMigrationData();
      const baseData = {
        searchContractId: nextContractId,
        status: "idle" as const,
        timestamp: Date.now(),
      };
      await storage.setMigrationData(baseData as MigrationData);
      sgp.autoSearchContract(nextContractId);
    },
    [activeContractId]
  );

  // Polling fallback: verifica o status da fila no storage a cada 3s
  React.useEffect(() => {
    if (!activeContractId || !queue || queue.length === 0) return;

    const check = async () => {
      if (hasScheduledSkipRef.current === activeContractId) return;
      const globalQ = await storage.getGlobalQueue();
      if (!globalQ?.statuses) return;
      const status = globalQ.statuses[activeContractId];
      if (status === "concluido" || status === "já lançado" || status === "concluido full") {
        const nextGlobalId = queue[globalQ.index];
        if (nextGlobalId && nextGlobalId !== activeContractId) {
          executeSkip(nextGlobalId);
        } else if (globalQ.index < queue.length - 1) {
          handleNextInQueue();
        }
      }
    };

    pollTimerRef.current = setInterval(check, 3000);
    return () => {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [activeContractId, queue, handleNextInQueue, executeSkip]);

  // Auto-pular comodato concluído ou já lançado se estiver na fila e habilitado
  React.useEffect(() => {
    const autoSkip = uiSettings?.autoSkipCompletedComodato !== false;
    if (!isAlreadyConcluido || !activeContractId) {
      hasScheduledSkipRef.current = null;
      return;
    }

    if (!queue || queue.length === 0 || !autoSkip) {
      return;
    }

    if (hasScheduledSkipRef.current === activeContractId) {
      return;
    }

    const currentGlobalContractId = queue[queueIndex];

    if (activeContractId !== currentGlobalContractId) {
      // Caso 1: O index da fila já foi avançado
      if (currentGlobalContractId) {
        executeSkip(currentGlobalContractId);
      } else {
        toast.success("Fila finalizada! Todos os contratos processados. 🚀");
      }
    } else {
      // Caso 2: O index ainda não foi avançado, mas o contrato atual já está concluído
      if (queueIndex < queue.length - 1) {
        hasScheduledSkipRef.current = activeContractId;
        toast.warning(`Contrato ${activeContractId} já lançado/concluído! Avançando fila global...`, 3000);
        handleNextInQueue();
      } else {
        toast.success("Fila finalizada! Todos os contratos processados. 🚀");
      }
    }
  }, [isAlreadyConcluido, queue, queueIndex, activeContractId, uiSettings?.autoSkipCompletedComodato, handleNextInQueue, executeSkip]);

  return (
    <div className="sgp-comodato animate-fade">
      {/* Cabeçalho do Módulo de Comodato */}
      <div className="sgp-module-header" style={{ paddingBottom: "16px" }}>
        <span className="sgp-module-title-lg">
          <Icon name="📦" size={14} /> Módulo: Comodato
          {comodatoCheckStatus === "checking" && (
            <span className="sgp-module-status-warning">
              <Icon name="●" size={12} /> Verificando...
            </span>
          )}
          {comodatoCheckStatus === "not_launched" && (
            <span className="sgp-module-status-success">
              <Icon name="✅" size={14} /> Verificado
            </span>
          )}
          {comodatoCheckStatus === "launched" && (
            <span className="sgp-module-status-error">
              <Icon name="✔" size={14} /> Comodato já existe
            </span>
          )}
        </span>
        <button
          className="sgp-btn sgp-btn-secondary sgp-module-btn-mudar"
          onClick={async () => {
            setWorkMode("menu");
            await storage.setUiSettings({ currentMode: "menu" });
          }}
        >
          Mudar Módulo
        </button>
      </div>

      {/* PAINEL DE AGUARDANDO INÍCIO OU COOPERAÇÃO EM LOTE */}
      {isDestino
        ? !hasCollected && (
            <div className="sgp-card sgp-card-waiting-start animate-fade" style={{ borderColor: "var(--sgp-error)" }}>
              <div className="sgp-card-title sgp-card-waiting-title sgp-text-error">
                <Icon name="⚠️" size={16} /> MÓDULO DE COMODATO
              </div>
              <p className="sgp-card-waiting-desc sgp-mb-0">
                Você está no servidor de destino <b>SGP .53</b>. <br />
                <br />
                Para iniciar o fluxo de um novo comodato, por favor acesse o servidor de origem <b>SGP .35</b>, entre no <b>contrato de internet</b> do cliente e inicie o comodato por lá.
              </p>
            </div>
          )
        : (!hasCollected || (queue && queue.length > 0)) && (
            <div className="sgp-card sgp-card-waiting-start animate-fade">
              {!queue || queue.length === 0 ? (
                <>
                  <div className="sgp-card-title sgp-card-waiting-title">
                    <Icon name="🛰️" size={16} /> AGUARDANDO INÍCIO
                  </div>
                  <p className="sgp-card-waiting-desc">
                    Para começar, <b>pesquise o cliente</b> no SGP .35 e entre no <b>contrato de internet</b> dele para carregar os dados. Use as opções do <b>Painel Central</b> para preencher o comodato.
                  </p>
                </>
              ) : (
                <div className="sgp-queue-mode-banner">
                  <span className="sgp-queue-mode-title">
                    <Icon name="🤖" size={16} /> MODO FILA EM LOTE ATIVO
                  </span>
                  <span>Selecione um cliente na fila abaixo para iniciar. A busca rápida abaixo serve como fallback manual.</span>
                </div>
              )}

              <div className="sgp-mt-12">
                <ContractSearch />
              </div>

              {/* FILA DE COMODATO EM LOTE */}
              <SharedQueuePanel
                titleLabel="FILA DE COMODATO EM LOTE"
                queue={queue}
                queueIndex={queueIndex}
                queueStatuses={queueStatuses}
                queueTabAssignments={queueTabAssignments}
                showQueueStatus={showQueueStatus}
                setShowQueueStatus={setShowQueueStatus}
                setShowQueueModal={setShowQueueModal}
                handleClearQueue={handleClearQueue}
                handleNextInQueue={handleNextInQueue}
                onPlayQueueItem={async (currentId) => {
                  if (currentId) {
                    clearComodatoSessionKeys(currentId);
                    sessionStorage.setItem("sgp_search_in_progress", "true");
                    await storage.removeBackup(currentId);
                    const globalQ = await storage.getGlobalQueue();
                    if (globalQ) {
                      const updatedStatuses = { ...(globalQ.statuses || {}) };
                      delete updatedStatuses[currentId];
                      await storage.setGlobalQueue(globalQ.queue || [], globalQ.index || 0, updatedStatuses, globalQ.tabAssignments || {}, globalQ.contractToTaskMap || {});
                    }
                  }
                  await storage.clearMigrationData();
                  const baseData = {
                    searchContractId: currentId,
                    status: "idle" as const,
                    timestamp: Date.now(),
                  };
                  await storage.setMigrationData(baseData as MigrationData);

                  await setQueueIndexToContract(currentId);
                  sgp.autoSearchContract(currentId);
                }}
              />
            </div>
          )}

      {/* Dados Coletados na Origem */}
      <CollectedClientCard collectedData={collectedData} />

      {/* Painel Central de Ações */}
      <div className="sgp-card">
        {/* Passo 1: Seleção do Equipamento */}
        <EquipmentSelector
          options={options}
          selectedOption={selectedOption}
          onSelectOption={handleSelectOption}
          suggestedEquipment={suggestedEquipment}
          onFindSuggestion={() => handleFindSuggestion(true, activeContractId || (queue && queue.length > 0 ? queue[queueIndex] : undefined))}
          isSearchingSuggestion={isSearchingSuggestion}
        />

        {/* Passo 2: Processo de Cadastro & Botão de Saída */}
        <ComodatoProcessActions selectedOption={selectedOption} onStartComodato={handleStartComodato} onLancamentoSaida={handleLancamentoSaida} onFinishComodato={handleFinishComodato} collectedData={collectedData} isAlreadyConcluido={!!isAlreadyConcluido} />
      </div>

      {/* Botão de Emergência / Resetar */}
      {hasCollected && !window.location.host.includes("53") && (
        <button className="sgp-btn sgp-btn-secondary sgp-btn-emergency-reset sgp-mt-16 sgp-mb-16" onClick={handleReset}>
          Reiniciar / Limpar tudo
        </button>
      )}

      {/* Overlay de Ação Rápida (Disponível quando na tela de criação de comodato no SGP .53) */}
      <ComodatoActionOverlay screen={screen} selectedLabel={selectedLabel} onFill={handleFillComodato} onSave={handleSaveComodato} />
    </div>
  );
};
