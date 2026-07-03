import { memo } from "react";
import { DESTINO } from "../../../lib/constants";
import { Icon } from "../../../lib/Icon";
import { SELECTORS } from "../../../lib/selectors";
import type { MigrationData } from "../../../types/migration";

interface FinishSectionProps {
  data: MigrationData;
  handleSetFixedIp: () => void;
  handleFinishAndReset: (closeTab?: boolean) => void;
}

export const FinishSection = memo<FinishSectionProps>(
  ({ data, handleSetFixedIp, handleFinishAndReset }) => {
    if (!(data.completedSteps || []).includes("check_online")) return null;

    return (
      <div className="sgp-finish-section">
        {data.ip && !(data.completedSteps || []).includes("set_fixed_ip") && (
          <div className="sgp-card sgp-card-ip-alert animate-fade">
            <div className="sgp-card-title">
              <Icon name="⚠️" size={16} /> IP FIXO DETECTADO
            </div>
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
              <Icon name="🌐" size={16} /> Adicionar IP Fixo no .53
            </button>
          </div>
        )}

        <button
          className="sgp-btn sgp-btn-success sgp-finish-pulse sgp-btn-large"
          onClick={() => handleFinishAndReset(true)}
        >
          <Icon name="✨" size={16} /> Finalizar Migração{" "}
          <Icon name="✨" size={16} />
        </button>
      </div>
    );
  }
);
