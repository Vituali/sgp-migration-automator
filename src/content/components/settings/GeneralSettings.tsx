import { useState } from "react";
import { Icon } from "../../../lib/Icon";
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
      <div className="setting-group sgp-mb-8">
        <div
          onClick={() => setExpandedGeral((p) => !p)}
          className="sgp-settings-collapsible-header"
        >
          <span className="sgp-settings-label-small">
            <Icon name="⚙️" size={14} /> Geral
          </span>
          <span
            className={`sgp-settings-collapsible-arrow${expandedGeral ? " expanded" : ""}`}
          >
            <Icon name="▼" size={10} />
          </span>
        </div>
        {expandedGeral && (
          <div className="setting-control popup-settings-list animate-fade sgp-settings-content">
            <div className="popup-settings-row">
              <div className="popup-settings-info-col">
                <span
                  className="popup-title-text sgp-settings-title-sm"
                  style={{
                    color: isSimulationMode
                      ? "var(--sgp-warning)"
                      : "var(--sgp-text-bold)",
                    fontWeight: isSimulationMode ? "bold" : "normal",
                  }}
                >
                  Modo Simulação (SAFE)
                </span>
                <span className="popup-desc-text sgp-settings-desc-sm">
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

      <div className="setting-group sgp-mb-8">
        <div
          onClick={() => setExpandedInterface((p) => !p)}
          className="sgp-settings-collapsible-header"
        >
          <span className="sgp-settings-label-small">
            <Icon name="🎨" size={14} /> Interface
          </span>
          <span
            className={`sgp-settings-collapsible-arrow${expandedInterface ? " expanded" : ""}`}
          >
            <Icon name="▼" size={10} />
          </span>
        </div>
        {expandedInterface && (
          <div className="setting-control popup-settings-list animate-fade sgp-settings-content">
            <div className="sgp-flex-col-gap-6 sgp-p-8">
              <div className="sgp-flex-row">
                <span className="popup-title-text sgp-text-bold sgp-text-sm">
                  Largura da Sidebar
                </span>
                <span className="sgp-text-accent sgp-text-bold sgp-text-sm">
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
                className="sgp-w-full"
              />
              <div className="setting-info sgp-text-xxs">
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
