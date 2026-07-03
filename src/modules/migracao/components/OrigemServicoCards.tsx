import { memo } from "react";
import { DataPreview } from "../../../content/components";
import { findContractLink } from "../../../lib/domHelpers";
import { Icon } from "../../../lib/Icon";
import type { MigrationData } from "../../../types/migration";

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

export const OrigemServicoCards = memo<OrigemServicoCardsProps>(
  ({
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
          <div className="sgp-card-title">
            <Icon name="📌" size={16} /> ENTRAR NO CONTRATO
          </div>
          <button
            disabled={isProcessing || undefined}
            className="sgp-btn sgp-btn-primary"
            onClick={() => {
              const links = Array.from(
                document.querySelectorAll(
                  'a[href*="/admin/servicos/internet/"]'
                )
              ) as HTMLElement[];
              const targetLink = findContractLink(links, data);
              if (targetLink) targetLink.click();
              else alert("Nenhum contrato de internet encontrado.");
            }}
          >
            {isProcessing ? (
              <>
                <span className="sgp-spin">
                  <Icon name="⚙️" size={14} />
                </span>{" "}
                Localizando e entrando...
              </>
            ) : (
              <>
                <Icon name="🚀" size={16} /> 1. Entrar no Contrato (Internet)
                (Auto)
              </>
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
            <>
              <Icon name="⚠️" size={16} /> Offline (Continuar?)
            </>
          ) : isMigrated ? (
            <>
              <Icon name="⚠️" size={16} /> Já Migrado (Continuar?)
            </>
          ) : startMigrationCountdown > 0 ? (
            <>
              <Icon name="⚡" size={16} /> Iniciando Automático em{" "}
              {startMigrationCountdown}s...
            </>
          ) : (
            <>
              <Icon name="🚀" size={16} /> 1. Iniciar Migração
            </>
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
            <Icon name="🚀" size={16} /> 1. Confirmar e Iniciar Automação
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
  )
);
