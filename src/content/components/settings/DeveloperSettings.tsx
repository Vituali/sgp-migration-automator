import { useState } from "react";
import { Icon } from "../../../lib/Icon";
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
    <div className="setting-group sgp-mb-8">
      <div
        onClick={() => setExpanded((p) => !p)}
        className="sgp-settings-collapsible-header"
      >
        <span className="sgp-settings-label-accent">
          <Icon name="🛠️" size={14} /> Desenvolvedor
        </span>
        <span
          className={`sgp-settings-collapsible-arrow${expanded ? " expanded" : ""}`}
        >
          <Icon name="▼" size={10} />
        </span>
      </div>
      {expanded && (
        <div className="setting-control popup-settings-list animate-fade sgp-settings-content">
          <div className="popup-settings-row">
            <div className="popup-settings-info-col">
              <span className="popup-title-text sgp-settings-title-sm">
                Mostrar Histórico
              </span>
              <span className="popup-desc-text sgp-settings-desc-sm">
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
