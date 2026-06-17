import { useState } from "react";
import { storage } from "../../../lib/storage";

interface MigrationSettingsProps {
  showDataPreview: boolean;
  setShowDataPreview: (v: boolean) => void;
  disableOltAltoAlert: boolean;
  setDisableOltAltoAlert: (v: boolean) => void;
  skipResetOnu: boolean;
  setSkipResetOnu: (v: boolean) => void;
  showWorkPace: boolean;
  setShowWorkPace: (v: boolean) => void;
  isDeveloperMode: boolean;
}

export const MigrationSettings: React.FC<MigrationSettingsProps> = ({
  showDataPreview,
  setShowDataPreview,
  disableOltAltoAlert,
  setDisableOltAltoAlert,
  skipResetOnu,
  setSkipResetOnu,
  showWorkPace,
  setShowWorkPace,
  isDeveloperMode,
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
            color: "rgba(255, 255, 255, 0.8)",
            fontWeight: "bold",
          }}
        >
          🚀 Migração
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
                Mostrar Prévia de Dados
              </span>
              <span className="popup-desc-text" style={{ fontSize: "0.65rem" }}>
                Card com dados coletados na origem
              </span>
            </div>
            <label className="switch">
              <input
                id="chk-data-preview"
                type="checkbox"
                checked={showDataPreview}
                onChange={async (e) => {
                  const val = e.target.checked;
                  setShowDataPreview(val);
                  await storage.setUiSettings({ showDataPreview: val });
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
                Silenciar OLT Nokia Alto
              </span>
              <span className="popup-desc-text" style={{ fontSize: "0.65rem" }}>
                Desativa alerta sonoro de OLT Nokia alta
              </span>
            </div>
            <label className="switch">
              <input
                id="chk-olt-alto"
                type="checkbox"
                checked={disableOltAltoAlert}
                onChange={async (e) => {
                  const val = e.target.checked;
                  setDisableOltAltoAlert(val);
                  await storage.setUiSettings({ disableOltAltoAlert: val });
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
                Pular Reset ONU
              </span>
              <span className="popup-desc-text" style={{ fontSize: "0.65rem" }}>
                Ignora o reset de ONU no comando TL1 Nokia
              </span>
            </div>
            <label className="switch">
              <input
                id="chk-skip-reset-onu"
                type="checkbox"
                checked={skipResetOnu}
                onChange={async (e) => {
                  const val = e.target.checked;
                  setSkipResetOnu(val);
                  await storage.setUiSettings({ skipResetOnu: val });
                }}
              />
              <span className="slider"></span>
            </label>
          </div>

          {isDeveloperMode && (
            <div
              className="popup-settings-row popup-settings-row-divider"
              style={{ paddingTop: "10px", marginTop: "4px" }}
            >
              <div className="popup-settings-info-col">
                <span
                  className="popup-title-text"
                  style={{ fontSize: "0.8rem", color: "var(--sgp-accent)" }}
                >
                  Mostrar Meta Diária
                </span>
                <span
                  className="popup-desc-text"
                  style={{ fontSize: "0.65rem" }}
                >
                  Exibe ritmo e meta de trabalho diário
                </span>
              </div>
              <label className="switch">
                <input
                  id="chk-show-meta"
                  type="checkbox"
                  checked={showWorkPace}
                  onChange={async (e) => {
                    const val = e.target.checked;
                    setShowWorkPace(val);
                    await storage.setUiSettings({ showWorkPace: val });
                  }}
                />
                <span className="slider"></span>
              </label>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
