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
  autoSkipOfflineAndMigrated: boolean;
  setAutoSkipOfflineAndMigrated: (val: boolean) => void;
  autoSkipCompletedComodato: boolean;
  setAutoSkipCompletedComodato: (val: boolean) => void;
  skipResetOnu: boolean;
  setSkipResetOnu: (val: boolean) => void;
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
  setAutoConfirm,
  autoSkipOfflineAndMigrated,
  setAutoSkipOfflineAndMigrated,
  autoSkipCompletedComodato,
  setAutoSkipCompletedComodato,
  skipResetOnu,
  setSkipResetOnu,
}) => {
  if (!showSettings) return null;

  return (
    <div className="animate-fade sgp-settings-panel">
      <div
        className="sgp-flex-row"
        style={{
          borderBottom: "1px solid rgba(255, 255, 255, 0.15)",
          paddingBottom: "6px",
        }}
      >
        <span className="sgp-settings-header-label">CONFIGURAÇÕES EXTRAS</span>
        <button
          onClick={() => setShowSettings(false)}
          className="sgp-settings-close-btn"
        >
          Fechar
        </button>
      </div>

      {/* CATEGORIA: GERAL */}
      <div className="sgp-settings-category-title">⚙️ Geral</div>

      <div className="sgp-flex-row">
        <label
          className={`sgp-settings-label ${isSimulationMode ? "simulation-active" : ""}`}
          htmlFor="chk-simulation"
        >
          Modo Simulação (SAFE)
        </label>
        <input
          id="chk-simulation"
          type="checkbox"
          checked={isSimulationMode}
          onChange={toggleSimulation}
        />
      </div>

      {/* CATEGORIA: MIGRAÇÃO */}
      <div className="sgp-settings-category-title">🚀 Migração</div>

      <div className="sgp-flex-row">
        <label className="sgp-settings-label" htmlFor="chk-olt-alto">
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

      <div className="sgp-flex-row">
        <label className="sgp-settings-label" htmlFor="chk-data-preview">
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

      <div className="sgp-flex-row">
        <label className="sgp-settings-label" htmlFor="chk-skip-reset-onu">
          Pular Reset ONU (Fiberhome)
        </label>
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
      </div>

      {isDeveloperMode && (
        <div className="sgp-flex-row">
          <label
            className="sgp-settings-label sgp-settings-label-accent"
            htmlFor="chk-show-meta"
          >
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
      )}

      {isDeveloperMode && (
        <>
          <div
            className="sgp-flex-row sgp-settings-divider-error"
            style={{ borderTop: "none", paddingTop: 0 }}
          >
            <label
              className="sgp-settings-label sgp-settings-label-error"
              htmlFor="chk-full-auto"
            >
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

          <div className="sgp-flex-row">
            <label
              className="sgp-settings-label sgp-settings-label-accent"
              htmlFor="chk-auto-timer"
            >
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

          <div className="sgp-flex-row">
            <label
              className="sgp-settings-label sgp-settings-label-accent"
              htmlFor="chk-auto-next"
            >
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

          <div className="sgp-flex-row">
            <label
              className="sgp-settings-label sgp-settings-label-accent"
              htmlFor="chk-auto-confirm"
            >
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

          <div className="sgp-flex-row">
            <label
              className="sgp-settings-label sgp-settings-label-accent"
              htmlFor="chk-auto-skip"
            >
              Pular Offline/Já Migrado ⏭️
            </label>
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
          </div>
        </>
      )}

      {/* CATEGORIA: COMODATO */}
      <div className="sgp-settings-category-title">📦 Comodato</div>

      <div className="sgp-flex-row">
        <label
          className="sgp-settings-label"
          htmlFor="chk-auto-skip-completed-comodato"
        >
          Pular Comodato Concluído Auto ⏭️
        </label>
        <input
          id="chk-auto-skip-completed-comodato"
          type="checkbox"
          checked={autoSkipCompletedComodato}
          onChange={async (e) => {
            const val = e.target.checked;
            setAutoSkipCompletedComodato(val);
            await storage.setUiSettings({ autoSkipCompletedComodato: val });
          }}
        />
      </div>

      {/* CATEGORIA: SERVIÇOS */}
      <div className="sgp-settings-category-title">🛠️ Serviços</div>
      <div
        style={{
          fontSize: "0.75rem",
          color: "var(--sgp-text-muted)",
          fontStyle: "italic",
          padding: "4px 0",
        }}
      >
        Sem opções disponíveis no momento.
      </div>
    </div>
  );
};
