import type React from "react";
import { memo } from "react";
import { DataPreview } from "../../../content/components";
import { Icon } from "../../../lib/Icon";
import { SELECTORS } from "../../../lib/selectors";
import { sgp } from "../../../lib/sgp";
import { toast } from "../../../lib/toast";
import type { MigrationData, StepId } from "../../../types/migration";

interface DestinoAuthCardProps {
  data: MigrationData;
  updateData: (updates: Partial<MigrationData>) => void;
  provisionCountdown: number;
  isFullyAutomatic: boolean;
  isProcessingRef: React.MutableRefObject<boolean>;
  handleProvision: () => void;
}

export const DestinoAuthCard = memo<DestinoAuthCardProps>(
  ({
    data,
    updateData,
    provisionCountdown,
    isFullyAutomatic,
    isProcessingRef,
    handleProvision,
  }) => (
    <div className="sgp-flex-col-gap-8">
      <div className="sgp-mb-8">
        <DataPreview data={data} onUpdate={updateData} />
      </div>

      {!(data.completedSteps || []).includes("auth_onu") &&
        ((window as unknown as Record<string, boolean>)._auth_fill_triggered ||
          provisionCountdown > 0) && (
          <button
            disabled={provisionCountdown > 0}
            className={`sgp-btn ${provisionCountdown > 0 ? "sgp-btn-secondary" : "sgp-btn-success"} sgp-btn-provision-confirm`}
            title={
              provisionCountdown > 0
                ? "Aguarde o temporizador..."
                : "Atalho: Alt + Enter"
            }
            style={{
              cursor: provisionCountdown > 0 ? "not-allowed" : "pointer",
              opacity: provisionCountdown > 0 ? 0.7 : 1,
            }}
            onClick={() => {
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
                btn.click();
              } else {
                toast.error("Botão Cadastrar não encontrado na página.");
              }
            }}
          >
            {provisionCountdown > 0 ? (
              <>
                <Icon name="⏳" size={16} /> Verifique os dados (
                {provisionCountdown}s)...
              </>
            ) : (
              <>
                <Icon name="🛠️" size={16} /> <Icon name="✅" size={16} />{" "}
                Confirmar Cadastro (Manual)
              </>
            )}
          </button>
        )}

      {provisionCountdown === 0 && (
        <button
          className="sgp-btn sgp-btn-primary"
          onClick={() => {
            if (isFullyAutomatic) {
              handleProvision();
            } else {
              if (isProcessingRef.current) return;
              isProcessingRef.current = true;
              sgp.fillAuthOnu(data, false).finally(() => {
                isProcessingRef.current = false;
              });
            }
          }}
        >
          <Icon name="🚀" size={16} /> 3. Auto-Preencher Formulário
        </button>
      )}
    </div>
  )
);
