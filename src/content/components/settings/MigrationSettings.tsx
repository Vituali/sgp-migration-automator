import { useState } from "react";
import { Icon } from "../../../lib/Icon";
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
    <div className="setting-group sgp-mb-8">
      <div
        onClick={() => setExpanded((p) => !p)}
        className="sgp-settings-collapsible-header"
      >
        <span className="sgp-settings-label-small">
          <Icon name="🚀" size={14} /> Migração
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
                Mostrar Prévia de Dados
              </span>
              <span className="popup-desc-text sgp-settings-desc-sm">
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

          <div className="popup-settings-row popup-settings-row-divider sgp-settings-divider-row">
            <div className="popup-settings-info-col">
              <span className="popup-title-text sgp-settings-title-sm">
                Silenciar OLT Nokia Alto
              </span>
              <span className="popup-desc-text sgp-settings-desc-sm">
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

          <div className="popup-settings-row popup-settings-row-divider sgp-settings-divider-row">
            <div className="popup-settings-info-col">
              <span className="popup-title-text sgp-settings-title-sm">
                Pular Reset ONU
              </span>
              <span className="popup-desc-text sgp-settings-desc-sm">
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
            <div className="popup-settings-row popup-settings-row-divider sgp-settings-divider-row">
              <div className="popup-settings-info-col">
                <span className="popup-title-text sgp-settings-title-sm sgp-text-accent">
                  Mostrar Meta Diária
                </span>
                <span className="popup-desc-text sgp-settings-desc-sm">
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
