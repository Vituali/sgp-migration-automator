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
import { storage } from "../../lib/storage";
import { sgp } from "../../lib/sgp";
import { toast } from "../../lib/toast";
import type { MigrationData } from "../../types/migration";
import { ContractSearch, SharedQueuePanel } from "../../content/components";
import { useComodato } from "./hooks/useComodato";
import { CollectedClientCard } from "./components/CollectedClientCard";
import { EquipmentSelector } from "./components/EquipmentSelector";
import { ComodatoProcessActions } from "./components/ComodatoProcessActions";
import { ComodatoActionOverlay } from "./components/ComodatoActionOverlay";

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

export const ComodatoModule: React.FC<ComodatoModuleProps> = ({
  data,
  setWorkMode,
  screen,
  queue,
  queueIndex,
  queueStatuses,
  queueTabAssignments,
  showQueueStatus,
  setShowQueueStatus,
  setShowQueueModal,
  handleNextInQueue,
  handleClearQueue,
  handleReset,
  updateQueueStatus,
}) => {
  const {
    selectedOption,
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
    uiSettings,
  } = useComodato(data, screen, updateQueueStatus);

  const selectedLabel =
    options.find((o) => o.id === selectedOption)?.label || "Equipamento";
  const isDestino = window.location.host.includes("53");
  const hasCollected = !!(
    collectedData?.contratoIdOrigem || collectedData?.loginOriginal
  );
  const activeContractId =
    collectedData?.searchContractId || collectedData?.contratoIdOrigem;
  const isAlreadyConcluido =
    activeContractId && queueStatuses
      ? queueStatuses[activeContractId] === "concluido" ||
        queueStatuses[activeContractId] === "já lançado"
      : false;

  const hasScheduledSkipRef = React.useRef<string | null>(null);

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
      // Caso 1: O index da fila já foi avançado (ex: por outra aba do .53 que terminou e fechou)
      // Precisamos apenas sincronizar a aba atual do .35 para o novo contrato ativo na fila
      if (currentGlobalContractId) {
        hasScheduledSkipRef.current = activeContractId;
        toast.warning(
          `Contrato ${activeContractId} concluído/lançado! Carregando próximo da fila: ${currentGlobalContractId} em 2s...`,
          3000
        );
        const timer = setTimeout(async () => {
          await storage.clearMigrationData();
          const baseData = {
            searchContractId: currentGlobalContractId,
            status: "idle" as const,
            timestamp: Date.now(),
          };
          await storage.setMigrationData(baseData as MigrationData);
          sgp.autoSearchContract(currentGlobalContractId);
        }, 2000);
        return () => clearTimeout(timer);
      } else {
        toast.success("Fila finalizada! Todos os contratos processados. 🚀");
      }
    } else {
      // Caso 2: O index ainda não foi avançado, mas o contrato atual da página já está concluído
      // (ex: verificação de comodato silenciosa que acabou de detectar que já foi lançado)
      // Precisamos avançar a fila global
      if (queueIndex < queue.length - 1) {
        hasScheduledSkipRef.current = activeContractId;
        toast.warning(
          `Contrato ${activeContractId} já lançado/concluído! Avançando fila global em 2s...`,
          3000
        );
        const timer = setTimeout(() => {
          handleNextInQueue();
        }, 2000);
        return () => clearTimeout(timer);
      } else {
        toast.success("Fila finalizada! Todos os contratos processados. 🚀");
      }
    }
  }, [
    isAlreadyConcluido,
    queue,
    queueIndex,
    activeContractId,
    uiSettings?.autoSkipCompletedComodato,
    handleNextInQueue,
  ]);

  return (
    <div className="sgp-comodato animate-fade">
      {/* Cabeçalho do Módulo de Comodato */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "4px 12px 16px 12px",
        }}
      >
        <span
          style={{
            fontSize: "0.7rem",
            fontWeight: "bold",
            color: "var(--sgp-accent)",
            opacity: 0.8,
            textTransform: "uppercase",
            letterSpacing: "1px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          📦 Módulo: Comodato
          {comodatoCheckStatus === "checking" && (
            <span
              style={{
                fontSize: "0.6rem",
                color: "#ff9800",
              }}
            >
              ● Verificando...
            </span>
          )}
          {comodatoCheckStatus === "not_launched" && (
            <span
              style={{
                fontSize: "0.6rem",
                color: "#4caf50",
                opacity: 1,
              }}
            >
              ✅ Verificado
            </span>
          )}
          {comodatoCheckStatus === "launched" && (
            <span
              style={{
                fontSize: "0.6rem",
                color: "#f44336",
                opacity: 1,
              }}
            >
              ✔ Comodato já existe
            </span>
          )}
        </span>
        <button
          className="sgp-btn sgp-btn-secondary"
          style={{
            padding: "4px 8px",
            fontSize: "0.65rem",
            width: "auto",
            background: "rgba(255,255,255,0.05)",
            opacity: 0.6,
          }}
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
            <div
              className="sgp-card sgp-card-waiting-start animate-fade"
              style={{ borderColor: "var(--sgp-error, #f38ba8)" }}
            >
              <div
                className="sgp-card-title sgp-card-waiting-title"
                style={{ color: "var(--sgp-error, #f38ba8)" }}
              >
                ⚠️ MÓDULO DE COMODATO
              </div>
              <p className="sgp-card-waiting-desc" style={{ marginBottom: 0 }}>
                Você está no servidor de destino <b>SGP .53</b>. <br />
                <br />
                Para iniciar o fluxo de um novo comodato, por favor acesse o
                servidor de origem <b>SGP .35</b>, entre no{" "}
                <b>contrato de internet</b> do cliente e inicie o comodato por
                lá.
              </p>
            </div>
          )
        : (!hasCollected || (queue && queue.length > 0)) && (
            <div className="sgp-card sgp-card-waiting-start animate-fade">
              {!queue || queue.length === 0 ? (
                <>
                  <div className="sgp-card-title sgp-card-waiting-title">
                    🛰️ AGUARDANDO INÍCIO
                  </div>
                  <p className="sgp-card-waiting-desc">
                    Para começar, <b>pesquise o cliente</b> no SGP .35 e entre
                    no <b>contrato de internet</b> dele para carregar os dados.
                    Use as opções do <b>Painel Central</b> para preencher o
                    comodato.
                  </p>
                </>
              ) : (
                <div
                  style={{
                    marginBottom: "16px",
                    fontSize: "0.75rem",
                    color: "var(--sgp-text-muted)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "4px",
                  }}
                >
                  <span
                    style={{
                      fontWeight: "bold",
                      color: "var(--sgp-accent)",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                    }}
                  >
                    🤖 MODO FILA EM LOTE ATIVO
                  </span>
                  <span>
                    Selecione um cliente na fila abaixo para iniciar. A busca
                    rápida abaixo serve como fallback manual.
                  </span>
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
                  await storage.setUiSettings({ isFullyAutomatic: false });
                  await storage.clearMigrationData();
                  const baseData = {
                    searchContractId: currentId,
                    status: "idle" as const,
                    timestamp: Date.now(),
                  };
                  await storage.setMigrationData(baseData as MigrationData);

                  const globalQ = await storage.getGlobalQueue();
                  if (globalQ) {
                    const idx = globalQ.queue.indexOf(currentId);
                    if (idx !== -1) {
                      await storage.setGlobalQueue(
                        globalQ.queue,
                        idx,
                        globalQ.statuses,
                        globalQ.tabAssignments,
                        globalQ.contractToTaskMap
                      );
                    }
                  }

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
          onFindSuggestion={() =>
            handleFindSuggestion(
              true,
              activeContractId ||
                (queue && queue.length > 0 ? queue[queueIndex] : undefined)
            )
          }
          isSearchingSuggestion={isSearchingSuggestion}
        />

        {/* Passo 2: Processo de Cadastro & Botão de Saída */}
        <ComodatoProcessActions
          selectedOption={selectedOption}
          onStartComodato={handleStartComodato}
          onLancamentoSaida={handleLancamentoSaida}
          onFinishComodato={handleFinishComodato}
          collectedData={collectedData}
          isAlreadyConcluido={!!isAlreadyConcluido}
        />
      </div>

      {/* Botão de Emergência / Resetar */}
      {hasCollected && !window.location.host.includes("53") && (
        <button
          className="sgp-btn sgp-btn-secondary sgp-btn-emergency-reset"
          style={{ marginTop: "16px", marginBottom: "16px" }}
          onClick={handleReset}
        >
          Reiniciar / Limpar tudo
        </button>
      )}

      {/* Overlay de Ação Rápida (Disponível quando na tela de criação de comodato no SGP .53) */}
      <ComodatoActionOverlay
        screen={screen}
        selectedLabel={selectedLabel}
        onFill={handleFillComodato}
        onSave={handleSaveComodato}
      />
    </div>
  );
};
