import React from "react";
import type { MigrationData } from "../../../types/migration";
import { SELECTORS } from "../../../lib/selectors";
import { DESTINO } from "../../../lib/constants";

interface FinishSectionProps {
  data: MigrationData;
  handleSetFixedIp: () => void;
  handleFinishAndReset: (closeTab?: boolean) => void;
}

export const FinishSection: React.FC<FinishSectionProps> = ({
  data,
  handleSetFixedIp,
  handleFinishAndReset,
}) => {
  if (!(data.completedSteps || []).includes("check_online")) return null;

  return (
    <div className="sgp-finish-section">
      {data.ip && !(data.completedSteps || []).includes("set_fixed_ip") && (
        <div className="sgp-card sgp-card-ip-alert animate-fade">
          <div className="sgp-card-title">⚠️ IP FIXO DETECTADO</div>
          <div className="sgp-ip-alert-desc">
            O cliente possui o IP fixo:{" "}
            <b style={{ color: "#fff" }}>{data.ip}</b>. <br />
            Não esqueça de vinculá-lo no destino!
          </div>
          <button
            className="sgp-btn sgp-btn-alert-pulse"
            onClick={() => {
              const hasField = document.querySelector(SELECTORS.destinoIp.ip);
              if (hasField) {
                handleSetFixedIp();
              } else {
                const url = `${DESTINO}/admin/servicos/internet/${data.servicoIdDestino}/?tab=0`;
                window.location.href = url;
              }
            }}
          >
            🌐 Adicionar IP Fixo no .53
          </button>
        </div>
      )}

      <button
        className="sgp-btn sgp-btn-success sgp-finish-pulse sgp-btn-large"
        onClick={() => handleFinishAndReset(true)}
      >
        ✨ Finalizar Migração ✨
      </button>
    </div>
  );
};
