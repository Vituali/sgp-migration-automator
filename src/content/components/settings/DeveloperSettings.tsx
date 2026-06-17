import { useState } from "react";
import { storage } from "../../../lib/storage";

interface DeveloperSettingsProps {
  showHistory: boolean;
  setShowHistory: (v: boolean) => void;
}

export const DeveloperSettings: React.FC<DeveloperSettingsProps> = ({
  showHistory,
  setShowHistory,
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
          🛠️ Desenvolvedor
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
          style={{ padding: "10px", marginTop: "4px", marginBottom: "8px" }}
        >
          <div className="popup-settings-row">
            <div className="popup-settings-info-col">
              <span className="popup-title-text" style={{ fontSize: "0.8rem" }}>
                Mostrar Histórico
              </span>
              <span className="popup-desc-text" style={{ fontSize: "0.65rem" }}>
                Exibe o histórico de migrações concluídas
              </span>
            </div>
            <label className="switch">
              <input
                id="chk-show-history"
                type="checkbox"
                checked={showHistory}
                onChange={async (e) => {
                  const val = e.target.checked;
                  setShowHistory(val);
                  await storage.setUiSettings({ showHistory: val });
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
