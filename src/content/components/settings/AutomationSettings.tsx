import { useState } from "react";
import { Icon } from "../../../lib/Icon";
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
    <div className="setting-group sgp-mb-8">
      <div
        onClick={() => setExpanded((p) => !p)}
        className="sgp-settings-collapsible-header"
      >
        <span className="sgp-settings-label-accent">
          <Icon name="🤖" size={14} /> Automação Avançada
        </span>
        <span
          className={`sgp-settings-collapsible-arrow${expanded ? " expanded" : ""}`}
        >
          <Icon name="▼" size={10} />
        </span>
      </div>
      {expanded && (
        <div
          className="setting-control popup-settings-list animate-fade sgp-settings-content"
          style={{ borderColor: "rgba(244, 63, 94, 0.3)" }}
        >
          <div className="popup-settings-row">
            <div className="popup-settings-info-col">
              <span className="popup-title-text sgp-settings-title-sm sgp-text-error sgp-text-bold">
                Automação Total (Mãos Livres)
              </span>
              <span className="popup-desc-text sgp-settings-desc-sm">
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

          <div className="popup-settings-row popup-settings-row-divider sgp-settings-divider-row">
            <div className="popup-settings-info-col">
              <span className="popup-title-text sgp-settings-title-sm">
                Desativar Timer 2s Auto
              </span>
              <span className="popup-desc-text sgp-settings-desc-sm">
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

          <div className="popup-settings-row popup-settings-row-divider sgp-settings-divider-row">
            <div className="popup-settings-info-col">
              <span className="popup-title-text sgp-settings-title-sm">
                Próximo da Fila Auto
              </span>
              <span className="popup-desc-text sgp-settings-desc-sm">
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

          <div className="popup-settings-row popup-settings-row-divider sgp-settings-divider-row">
            <div className="popup-settings-info-col">
              <span className="popup-title-text sgp-settings-title-sm">
                Confirmação Automática
              </span>
              <span className="popup-desc-text sgp-settings-desc-sm">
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

          <div className="popup-settings-row popup-settings-row-divider sgp-settings-divider-row">
            <div className="popup-settings-info-col">
              <span className="popup-title-text sgp-settings-title-sm">
                Pular Offline / Já Migrado
              </span>
              <span className="popup-desc-text sgp-settings-desc-sm">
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
