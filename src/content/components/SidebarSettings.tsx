import React from "react";
import { storage } from "../../lib/storage";

interface SidebarSettingsProps {
  showSettings: boolean;
  setShowSettings: (val: boolean) => void;
  isSimulationMode: boolean;
  toggleSimulation: () => void;
  disableOltAltoAlert: boolean;
  setDisableOltAltoAlert: (val: boolean) => void;
  showDataPreview: boolean;
  setShowDataPreview: (val: boolean) => void;
  isDeveloperMode: boolean;
  showWorkPace: boolean;
  setShowWorkPace: (val: boolean) => void;
  isFullyAutomatic: boolean;
  setIsFullyAutomatic: (val: boolean) => void;
  disableAutoStartTimer: boolean;
  setDisableAutoStartTimer: (val: boolean) => void;
  autoNextInQueue: boolean;
  setAutoNextInQueue: (val: boolean) => void;
  autoConfirm: boolean;
  setAutoConfirm: (val: boolean) => void;
}

export const SidebarSettings: React.FC<SidebarSettingsProps> = ({
  showSettings,
  setShowSettings,
  isSimulationMode,
  toggleSimulation,
  disableOltAltoAlert,
  setDisableOltAltoAlert,
  showDataPreview,
  setShowDataPreview,
  isDeveloperMode,
  showWorkPace,
  setShowWorkPace,
  isFullyAutomatic,
  setIsFullyAutomatic,
  disableAutoStartTimer,
  setDisableAutoStartTimer,
  autoNextInQueue,
  setAutoNextInQueue,
  autoConfirm,
  setAutoConfirm
}) => {
  if (!showSettings) return null;

  return (
    <div className="animate-fade" style={{
      background: "rgba(30, 30, 46, 0.95)",
      borderBottom: "1px solid var(--sgp-border)",
      padding: "12px 16px",
      display: "flex",
      flexDirection: "column",
      gap: 10
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: "0.75rem", fontWeight: "bold", color: "var(--sgp-text-muted)" }}>CONFIGURAÇÕES EXTRAS</span>
        <button
          onClick={() => setShowSettings(false)}
          style={{ background: "transparent", border: "none", color: "var(--sgp-error)", cursor: "pointer", fontSize: "0.8rem" }}
        >
          Fechar
        </button>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <label style={{ fontSize: "0.85rem", cursor: "pointer", fontWeight: "bold", color: isSimulationMode ? "var(--sgp-warning)" : "inherit" }} htmlFor="chk-simulation">
          Modo Simulação (SAFE)
        </label>
        <input
          id="chk-simulation"
          type="checkbox"
          checked={isSimulationMode}
          onChange={toggleSimulation}
        />
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <label style={{ fontSize: "0.85rem", cursor: "pointer" }} htmlFor="chk-olt-alto">
          Desativar Alerta OLT Nokia Alto
        </label>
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
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <label style={{ fontSize: "0.85rem", cursor: "pointer" }} htmlFor="chk-data-preview">
          Sempre mostrar Prévia de Dados
        </label>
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
      </div>

      {isDeveloperMode && (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid rgba(137, 180, 250, 0.3)", paddingTop: 8 }}>
            <label style={{ fontSize: "0.85rem", cursor: "pointer", color: "var(--sgp-accent)" }} htmlFor="chk-show-meta">
              Mostrar Meta Diária
            </label>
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
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid rgba(243, 139, 168, 0.3)", paddingTop: 8 }}>
            <label style={{ fontSize: "0.85rem", cursor: "pointer", fontWeight: "bold", color: "var(--sgp-error)" }} htmlFor="chk-full-auto">
              Automação Total (Mãos Livres) 🚀
            </label>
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
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid rgba(137, 180, 250, 0.3)", paddingTop: 8 }}>
            <label style={{ fontSize: "0.85rem", cursor: "pointer", color: "var(--sgp-accent)" }} htmlFor="chk-auto-timer">
              Desativar Timer de 2s (Auto-Start)
            </label>
            <input
              id="chk-auto-timer"
              type="checkbox"
              checked={disableAutoStartTimer}
              onChange={async (e) => {
                const val = e.target.checked;
                setDisableAutoStartTimer(val);
                await storage.setUiSettings({ disableAutoStartTimer: val });
              }}
            />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid rgba(137, 180, 250, 0.3)", paddingTop: 8 }}>
            <label style={{ fontSize: "0.85rem", cursor: "pointer", color: "var(--sgp-accent)" }} htmlFor="chk-auto-next">
              Próximo da Fila Automático 🤖
            </label>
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
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid rgba(137, 180, 250, 0.3)", paddingTop: 8 }}>
            <label style={{ fontSize: "0.85rem", cursor: "pointer", color: "var(--sgp-accent)" }} htmlFor="chk-auto-confirm">
              Confirmação Automática (Auto Alt+Enter) ⚡
            </label>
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
          </div>
        </>
      )}
    </div>
  );
};
