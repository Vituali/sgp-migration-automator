import { useState } from "react";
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
          📦 Comodato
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
                Pular Comodato Concluído
              </span>
              <span className="popup-desc-text" style={{ fontSize: "0.65rem" }}>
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

          <div
            className="popup-settings-row popup-settings-row-divider"
            style={{ paddingTop: "10px", marginTop: "4px" }}
          >
            <div className="popup-settings-info-col">
              <span className="popup-title-text" style={{ fontSize: "0.8rem" }}>
                Pular se já Lançado ao Entrar
              </span>
              <span className="popup-desc-text" style={{ fontSize: "0.65rem" }}>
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
