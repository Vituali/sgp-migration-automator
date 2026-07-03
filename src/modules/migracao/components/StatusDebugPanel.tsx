import { memo } from "react";
import { Icon } from "../../../lib/Icon";
import type { MigrationData, StepId } from "../../../types/migration";
import type { StepItem } from "../utils/stepConfig";

interface StatusDebugPanelProps {
  isStatusVisible: boolean;
  data: MigrationData;
  screen: string;
  steps: StepItem[];
  currentStep: StepId | undefined;
}

export const StatusDebugPanel = memo<StatusDebugPanelProps>(
  ({ isStatusVisible, data, screen, steps, currentStep }) => {
    if (!isStatusVisible || data.status === "idle") return null;

    return (
      <div className="sgp-status-debug-panel animate-fade">
        <div className="sgp-status-debug-row">
          <span className="sgp-debug-label">Status:</span>
          <span
            className={`sgp-status-badge ${(data.status || "idle").startsWith("destino_") ? "destino_" : data.status}`}
          >
            {(
              {
                idle: "AGUARDANDO INÍCIO",
                collecting: "COLETANDO DADOS",
                confirming: "CONFIRMANDO COLETA",
                origem_cancelando: "CANCELANDO CONTRATO (.35)",
                origem_login: "ALTERANDO LOGIN (.35)",
                origem_editando_onu: "EDITANDO ONU (.35)",
                origem_descadastrando: "DESCADASTRANDO ONU (.35)",
                destino_ready: "PRONTO P/ DESTINO (.53)",
                destino_ativando: "ATIVANDO CLIENTE (.53)",
                destino_provisionando: "PROVISIONANDO (.53)",
                done: "MIGRAÇÃO CONCLUÍDA ✅",
              } as Record<string, string>
            )[data.status || "idle"] || (data.status || "idle").toUpperCase()}
          </span>
        </div>
        <div className="sgp-status-debug-row">
          <span className="sgp-debug-label">Tela:</span>
          <span className="sgp-debug-value">
            {(
              {
                origem_cliente: "Contrato de internet no .35",
                origem_servico: "Serviço no .35",
                origem_contrato_cancel: "Cancelamento de contrato (.35)",
                origem_login_change: "Alteração de login (.35)",
                origem_onu_edit: "Edição de ONU (.35)",
                origem_onu_deauth: "Descadastro de ONU (.35)",
                destino_cliente_list: "Lista de clientes (.53)",
                destino_cliente: "Ficha do cliente (.53)",
                destino_servico: "Serviço no .53",
                destino_servico_info: "Informações do serviço (.53)",
                destino_fttx: "FTTx Detalhes (.53)",
                destino_onu_tl1: "Terminal TL1 (.53)",
                destino_status_add: "Ativação de status (.53)",
                destino_ip_add: "Adicionar IP Fixo (.53)",
                destino_auth_onu: "Cadastro de ONU (.53)",
              } as Record<string, string>
            )[screen] ||
              screen ||
              "—"}
          </span>
        </div>
        <div className="sgp-log-timeline">
          <div className="sgp-log-timeline-title">
            <Icon name="📋" size={14} /> LOG DE ATIVIDADES
          </div>
          {steps.map((s) => {
            const isDone = (data.completedSteps || []).includes(s.id);
            const isActive = s.id === currentStep;
            return (
              <div
                key={s.id}
                className={`sgp-log-entry ${isDone ? "done" : isActive ? "active" : "pending"}`}
              >
                <span className="sgp-log-icon">
                  {isDone ? (
                    <Icon name="✅" size={14} />
                  ) : isActive ? (
                    <Icon name="▶️" size={14} />
                  ) : (
                    <Icon name="⏳" size={14} />
                  )}
                </span>
                <span>{s.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }
);
