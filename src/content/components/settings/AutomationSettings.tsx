import { useState } from "react";
import { storage } from "../../../lib/storage";

interface AutomationSettingsProps {
  isFullyAutomatic: boolean;
  setIsFullyAutomatic: (v: boolean) => void;
  disableAutoStartTimer: boolean;
  setDisableAutoStartTimer: (v: boolean) => void;
  autoNextInQueue: boolean;
  setAutoNextInQueue: (v: boolean) => void;
  autoConfirm: boolean;
  setAutoConfirm: (v: boolean) => void;
  autoSkipOfflineAndMigrated: boolean;
  setAutoSkipOfflineAndMigrated: (v: boolean) => void;
}

export const AutomationSettings: React.FC<AutomationSettingsProps> = ({
  isFullyAutomatic,
  setIsFullyAutomatic,
  disableAutoStartTimer,
  setDisableAutoStartTimer,
  autoNextInQueue,
  setAutoNextInQueue,
  autoConfirm,
  setAutoConfirm,
  autoSkipOfflineAndMigrated,
  setAutoSkipOfflineAndMigrated,
}) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="setting-group" style={{ marginBottom: "8px" }}>
      <div
        onClick={() => setExpanded((p) => !p)}
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          cursor: "pointer",
          padding: "8px 10px",
          background: "rgba(255, 255, 255, 0.02)",
          border: "1px solid rgba(255, 255, 255, 0.05)",
          borderRadius: "6px",
          marginBottom: "6px",
          userSelect: "none",
          transition: "background 0.2s",
        }}
        className="sgp-glass-card-hover"
      >
        <span
          className="setting-label"
          style={{
            fontSize: "0.7rem",
            margin: 0,
            color: "var(--sgp-accent)",
            fontWeight: "bold",
          }}
        >
          🤖 Automação Avançada
        </span>
        <span
          style={{
            fontSize: "0.65rem",
            color: "var(--sgp-text-muted)",
            transform: expanded ? "rotate(180deg)" : "none",
            transition: "transform 0.2s ease",
          }}
        >
          ▼
        </span>
      </div>
      {expanded && (
        <div
          className="setting-control popup-settings-list animate-fade"
          style={{
            padding: "10px",
            borderColor: "rgba(244, 63, 94, 0.3)",
            marginTop: "4px",
            marginBottom: "8px",
          }}
        >
          <div className="popup-settings-row">
            <div className="popup-settings-info-col">
              <span
                className="popup-title-text"
                style={{
                  fontSize: "0.8rem",
                  color: "var(--sgp-error)",
                  fontWeight: "bold",
                }}
              >
                Automação Total (Mãos Livres)
              </span>
              <span className="popup-desc-text" style={{ fontSize: "0.65rem" }}>
                Executa todo o fluxo sem cliques do usuário
              </span>
            </div>
            <label className="switch">
              <input
                id="chk-full-auto"
                type="checkbox"
                checked={isFullyAutomatic}
                onChange={async (e) => {
                  const val = e.target.checked;
                  setIsFullyAutomatic(val);
                  await storage.setUiSettings({ isFullyAutomatic: val });
                }}
              />
              <span className="slider"></span>
            </label>
          </div>

          <div
            className="popup-settings-row popup-settings-row-divider"
            style={{ paddingTop: "10px", marginTop: "4px" }}
          >
            <div className="popup-settings-info-col">
              <span className="popup-title-text" style={{ fontSize: "0.8rem" }}>
                Desativar Timer 2s Auto
              </span>
              <span className="popup-desc-text" style={{ fontSize: "0.65rem" }}>
                Inicia o fluxo instantaneamente ao carregar
              </span>
            </div>
            <label className="switch">
              <input
                id="chk-auto-timer"
                type="checkbox"
                checked={disableAutoStartTimer}
                onChange={async (e) => {
                  const val = e.target.checked;
                  setDisableAutoStartTimer(val);
                  await storage.setUiSettings({
                    disableAutoStartTimer: val,
                  });
                }}
              />
              <span className="slider"></span>
            </label>
          </div>

          <div
            className="popup-settings-row popup-settings-row-divider"
            style={{ paddingTop: "10px", marginTop: "4px" }}
          >
            <div className="popup-settings-info-col">
              <span className="popup-title-text" style={{ fontSize: "0.8rem" }}>
                Próximo da Fila Auto
              </span>
              <span className="popup-desc-text" style={{ fontSize: "0.65rem" }}>
                Avança na fila automaticamente ao concluir
              </span>
            </div>
            <label className="switch">
              <input
                id="chk-auto-next"
                type="checkbox"
                checked={autoNextInQueue}
                onChange={async (e) => {
                  const val = e.target.checked;
                  setAutoNextInQueue(val);
                  await storage.setUiSettings({ autoNextInQueue: val });
                }}
              />
              <span className="slider"></span>
            </label>
          </div>

          <div
            className="popup-settings-row popup-settings-row-divider"
            style={{ paddingTop: "10px", marginTop: "4px" }}
          >
            <div className="popup-settings-info-col">
              <span className="popup-title-text" style={{ fontSize: "0.8rem" }}>
                Confirmação Automática
              </span>
              <span className="popup-desc-text" style={{ fontSize: "0.65rem" }}>
                Aprova coletas e formulários (Auto Alt+Enter)
              </span>
            </div>
            <label className="switch">
              <input
                id="chk-auto-confirm"
                type="checkbox"
                checked={autoConfirm}
                onChange={async (e) => {
                  const val = e.target.checked;
                  setAutoConfirm(val);
                  await storage.setUiSettings({ autoConfirm: val });
                }}
              />
              <span className="slider"></span>
            </label>
          </div>

          <div
            className="popup-settings-row popup-settings-row-divider"
            style={{ paddingTop: "10px", marginTop: "4px" }}
          >
            <div className="popup-settings-info-col">
              <span className="popup-title-text" style={{ fontSize: "0.8rem" }}>
                Pular Offline / Já Migrado
              </span>
              <span className="popup-desc-text" style={{ fontSize: "0.65rem" }}>
                Ignora contratos sem sinal ou já migrados
              </span>
            </div>
            <label className="switch">
              <input
                id="chk-auto-skip"
                type="checkbox"
                checked={autoSkipOfflineAndMigrated}
                onChange={async (e) => {
                  const val = e.target.checked;
                  setAutoSkipOfflineAndMigrated(val);
                  await storage.setUiSettings({
                    autoSkipOfflineAndMigrated: val,
                  });
                }}
              />
              <span className="slider"></span>
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
