import { useState } from "react";
import { storage } from "../../../lib/storage";

interface GeneralSettingsProps {
  isSimulationMode: boolean;
  toggleSimulation: () => void;
  sidebarWidth: "compact" | "default" | "expanded";
  setSidebarWidth: (v: "compact" | "default" | "expanded") => void;
}

export const GeneralSettings: React.FC<GeneralSettingsProps> = ({
  isSimulationMode,
  toggleSimulation,
  sidebarWidth,
  setSidebarWidth,
}) => {
  const [expandedGeral, setExpandedGeral] = useState(false);
  const [expandedInterface, setExpandedInterface] = useState(false);

  return (
    <>
      <div className="setting-group" style={{ marginBottom: "8px" }}>
        <div
          onClick={() => setExpandedGeral((p) => !p)}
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
            ⚙️ Geral
          </span>
          <span
            style={{
              fontSize: "0.65rem",
              color: "var(--sgp-text-muted)",
              transform: expandedGeral ? "rotate(180deg)" : "none",
              transition: "transform 0.2s ease",
            }}
          >
            ▼
          </span>
        </div>
        {expandedGeral && (
          <div
            className="setting-control popup-settings-list animate-fade"
            style={{ padding: "10px", marginTop: "4px", marginBottom: "8px" }}
          >
            <div className="popup-settings-row">
              <div className="popup-settings-info-col">
                <span
                  className="popup-title-text"
                  style={{
                    fontSize: "0.8rem",
                    color: isSimulationMode
                      ? "var(--sgp-warning)"
                      : "var(--sgp-text-bold)",
                    fontWeight: isSimulationMode ? "bold" : "normal",
                  }}
                >
                  Modo Simulação (SAFE)
                </span>
                <span
                  className="popup-desc-text"
                  style={{ fontSize: "0.65rem" }}
                >
                  Bloqueia salvamento no SGP
                </span>
              </div>
              <label className="switch">
                <input
                  id="chk-simulation"
                  type="checkbox"
                  checked={isSimulationMode}
                  onChange={toggleSimulation}
                />
                <span className="slider"></span>
              </label>
            </div>
          </div>
        )}
      </div>

      <div className="setting-group" style={{ marginBottom: "8px" }}>
        <div
          onClick={() => setExpandedInterface((p) => !p)}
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
            🎨 Interface
          </span>
          <span
            style={{
              fontSize: "0.65rem",
              color: "var(--sgp-text-muted)",
              transform: expandedInterface ? "rotate(180deg)" : "none",
              transition: "transform 0.2s ease",
            }}
          >
            ▼
          </span>
        </div>
        {expandedInterface && (
          <div
            className="setting-control popup-settings-list animate-fade"
            style={{ padding: "10px", marginTop: "4px", marginBottom: "8px" }}
          >
            <div
              className="popup-settings-row"
              style={{
                flexDirection: "column",
                alignItems: "stretch",
                gap: "6px",
                padding: "8px",
              }}
            >
              <div
                className="popup-settings-info-col"
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span
                  className="popup-title-text"
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: "bold",
                  }}
                >
                  Largura da Sidebar
                </span>
                <span
                  style={{
                    color: "var(--sgp-accent)",
                    fontWeight: "bold",
                    fontSize: "0.75rem",
                  }}
                >
                  {sidebarWidth === "compact"
                    ? "300px"
                    : sidebarWidth === "expanded"
                      ? "400px"
                      : "350px"}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="2"
                step="1"
                value={
                  sidebarWidth === "compact"
                    ? 0
                    : sidebarWidth === "expanded"
                      ? 2
                      : 1
                }
                onChange={async (e) => {
                  const idx = parseInt(e.target.value, 10);
                  const map: Array<"compact" | "default" | "expanded"> = [
                    "compact",
                    "default",
                    "expanded",
                  ];
                  setSidebarWidth(map[idx]);
                  await storage.setUiSettings({ sidebarWidth: map[idx] });
                }}
                style={{ width: "100%", margin: "2px 0" }}
              />
              <div
                className="setting-info"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "0.6rem",
                  color: "var(--sgp-text-muted)",
                }}
              >
                <span>300px</span>
                <span>350px</span>
                <span>400px</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
