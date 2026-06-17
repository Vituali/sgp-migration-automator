import React from "react";
import type { MigrationData } from "../../../types/migration";
import { findContractLink } from "../../../lib/domHelpers";
import { DataPreview } from "../../../content/components";

interface OrigemServicoCardsProps {
  screen: string;
  data: MigrationData;
  updateData: (updates: Partial<MigrationData>) => void;
  isProcessing: boolean;
  isOffline: boolean;
  isMigrated: boolean;
  startMigrationCountdown: number;
  handleStartMigration: (bypass?: boolean) => void;
  handleConfirmGathered: () => void;
  handleReset: () => void;
}

export const OrigemServicoCards: React.FC<OrigemServicoCardsProps> = ({
  screen,
  data,
  updateData,
  isProcessing,
  isOffline,
  isMigrated,
  startMigrationCountdown,
  handleStartMigration,
  handleConfirmGathered,
  handleReset,
}) => (
  <>
    {screen === "origem_cliente" && data.status !== "idle" && (
      <div className="sgp-card sgp-card-action-in-progress animate-fade">
        <div className="sgp-card-title">📌 ENTRAR NO CONTRATO</div>
        <button
          disabled={isProcessing || undefined}
          className="sgp-btn sgp-btn-primary"
          onClick={() => {
            const links = Array.from(
              document.querySelectorAll('a[href*="/admin/servicos/internet/"]')
            ) as HTMLElement[];
            const targetLink = findContractLink(links, data);
            if (targetLink) targetLink.click();
            else alert("Nenhum contrato de internet encontrado.");
          }}
        >
          {isProcessing ? (
            <>
              <span className="sgp-spin">⚙️</span> Localizando e entrando...
            </>
          ) : (
            <>🚀 1. Entrar no Contrato (Internet) (Auto)</>
          )}
        </button>
      </div>
    )}

    {screen === "origem_servico" && data.status === "idle" && (
      <button
        className={`sgp-btn ${isOffline || isMigrated ? "sgp-btn-warning" : "sgp-btn-primary"} ${startMigrationCountdown > 0 && !(isOffline || isMigrated) ? "sgp-btn-auto-countdown" : ""}`}
        onClick={() => handleStartMigration(true)}
      >
        {isOffline ? (
          <>⚠️ Offline (Continuar?)</>
        ) : isMigrated ? (
          <>⚠️ Já Migrado (Continuar?)</>
        ) : startMigrationCountdown > 0 ? (
          <>⚡ Iniciando Automático em {startMigrationCountdown}s...</>
        ) : (
          <>🚀 1. Iniciar Migração</>
        )}
      </button>
    )}

    {screen === "origem_servico" && data.status === "collecting" && (
      <>
        <DataPreview data={data} onUpdate={updateData} />
        <button
          className="sgp-btn sgp-btn-primary"
          onClick={handleConfirmGathered}
          title="Atalho: Alt + Enter"
        >
          🚀 1. Confirmar e Iniciar Automação
        </button>
        <div className="sgp-gather-feedback-text">
          Próximo passo: <b>1. Cancelar</b> e <b>2. Trocar Login</b> <br />
          (Serão feitos <b>AUTOMATICAMENTE</b> pela extensão)
        </div>
        <button
          className="sgp-btn sgp-btn-secondary sgp-btn-reset-sidebar"
          onClick={handleReset}
        >
          Recusar / Tentar Novamente
        </button>
      </>
    )}
  </>
);
