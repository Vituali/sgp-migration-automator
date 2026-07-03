import { useState } from "react";
import { Icon } from "../../../lib/Icon";
import { storage } from "../../../lib/storage";

interface ComodatoSettingsProps {
  autoSkipCompletedComodato: boolean;
  setAutoSkipCompletedComodato: (v: boolean) => void;
  autoSkipIfComodatoLaunched: boolean;
  setAutoSkipIfComodatoLaunched: (v: boolean) => void;
}

export const ComodatoSettings: React.FC<ComodatoSettingsProps> = ({
  autoSkipCompletedComodato,
  setAutoSkipCompletedComodato,
  autoSkipIfComodatoLaunched,
  setAutoSkipIfComodatoLaunched,
}) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="setting-group sgp-mb-8">
      <div
        onClick={() => setExpanded((p) => !p)}
        className="sgp-settings-collapsible-header"
      >
        <span className="sgp-settings-label-small">
          <Icon name="📦" size={14} /> Comodato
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
                Pular Comodato Concluído
              </span>
              <span className="popup-desc-text sgp-settings-desc-sm">
                Pula automaticamente se já estiver salvo
              </span>
            </div>
            <label className="switch">
              <input
                id="chk-auto-skip-completed-comodato"
                type="checkbox"
                checked={autoSkipCompletedComodato}
                onChange={async (e) => {
                  const val = e.target.checked;
                  setAutoSkipCompletedComodato(val);
                  await storage.setUiSettings({
                    autoSkipCompletedComodato: val,
                  });
                }}
              />
              <span className="slider"></span>
            </label>
          </div>

          <div className="popup-settings-row popup-settings-row-divider sgp-settings-divider-row">
            <div className="popup-settings-info-col">
              <span className="popup-title-text sgp-settings-title-sm">
                Pular se já Lançado ao Entrar
              </span>
              <span className="popup-desc-text sgp-settings-desc-sm">
                Pula automaticamente se já estiver lançado no .53 ao entrar no
                contrato
              </span>
            </div>
            <label className="switch">
              <input
                id="chk-auto-skip-if-comodato-launched"
                type="checkbox"
                checked={autoSkipIfComodatoLaunched}
                onChange={async (e) => {
                  const val = e.target.checked;
                  setAutoSkipIfComodatoLaunched(val);
                  await storage.setUiSettings({
                    autoSkipIfComodatoLaunched: val,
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
