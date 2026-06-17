import { useState, useEffect } from "react";
import "./App.css";
import { storage } from "./lib/storage";
import type { UiSettings } from "./lib/storage";
import { useDeveloperMode } from "./content/hooks/useDeveloperMode";

function App() {
  const { isDeveloperMode, handleVersionClick } = useDeveloperMode();
  const [settings, setSettings] = useState<UiSettings>({
    isStepsVisible: true,
    isStatusVisible: true,
    opacity: 0.95,
    isEnabled: true,
    isMasterEnabled: true,
    isFullyAutomatic: false,
    isDeveloperMode: false,
    isSimulationMode: false,
    showDataPreview: false,
    disableOltAltoAlert: false,
    showWorkPace: false,
    disableAutoStartTimer: false,
    autoNextInQueue: false,
    autoConfirm: false,
    autoSkipOfflineAndMigrated: true,
    autoSkipCompletedComodato: true,
    autoSkipIfComodatoLaunched: true,
    skipResetOnu: true,
    currentMode: "menu",
    comodatoOption: null,
  });

  useEffect(() => {
    async function loadSettings() {
      const saved = await storage.getUiSettings();
      setSettings(saved);
    }
    loadSettings();
  }, []);

  const updateOpacity = (val: number) => {
    setSettings((prev) => ({ ...prev, opacity: val }));
    storage.setUiSettings({ opacity: val });
  };

  const toggleSteps = () => {
    const next = !settings.isStepsVisible;
    setSettings((prev) => ({ ...prev, isStepsVisible: next }));
    storage.setUiSettings({ isStepsVisible: next });
  };

  const toggleStatus = () => {
    const next = !settings.isStatusVisible;
    setSettings((prev) => ({ ...prev, isStatusVisible: next }));
    storage.setUiSettings({ isStatusVisible: next });
  };

  const toggleMasterEnabled = () => {
    const next = !settings.isMasterEnabled;
    setSettings((prev) => ({
      ...prev,
      isMasterEnabled: next,
      isEnabled: next ? prev.isEnabled : false,
    }));
    storage.setUiSettings({
      isMasterEnabled: next,
      isEnabled: next ? settings.isEnabled : false,
    });
  };

  const toggleEnabled = () => {
    const next = !settings.isEnabled;
    setSettings((prev) => ({ ...prev, isEnabled: next }));
    storage.setUiSettings({ isEnabled: next });
  };

  const toggleFullyAutomatic = () => {
    const next = !settings.isFullyAutomatic;
    setSettings((prev) => ({ ...prev, isFullyAutomatic: next }));
    storage.setUiSettings({ isFullyAutomatic: next });
  };

  const toggleDataPreview = () => {
    const next = !settings.showDataPreview;
    setSettings((prev) => ({ ...prev, showDataPreview: next }));
    storage.setUiSettings({ showDataPreview: next });
  };

  const toggleOltAltoAlert = () => {
    const next = !settings.disableOltAltoAlert;
    setSettings((prev) => ({ ...prev, disableOltAltoAlert: next }));
    storage.setUiSettings({ disableOltAltoAlert: next });
  };

  const toggleAutoTimer = () => {
    const next = !settings.disableAutoStartTimer;
    setSettings((prev) => ({ ...prev, disableAutoStartTimer: next }));
    storage.setUiSettings({ disableAutoStartTimer: next });
  };

  const toggleAutoNext = () => {
    const next = !settings.autoNextInQueue;
    setSettings((prev) => ({ ...prev, autoNextInQueue: next }));
    storage.setUiSettings({ autoNextInQueue: next });
  };

  const toggleAutoConfirm = () => {
    const next = !settings.autoConfirm;
    setSettings((prev) => ({ ...prev, autoConfirm: next }));
    storage.setUiSettings({ autoConfirm: next });
  };

  const toggleAutoSkip = () => {
    const next = !settings.autoSkipOfflineAndMigrated;
    setSettings((prev) => ({ ...prev, autoSkipOfflineAndMigrated: next }));
    storage.setUiSettings({ autoSkipOfflineAndMigrated: next });
  };

  const toggleAutoSkipCompletedComodato = () => {
    const next = !settings.autoSkipCompletedComodato;
    setSettings((prev) => ({ ...prev, autoSkipCompletedComodato: next }));
    storage.setUiSettings({ autoSkipCompletedComodato: next });
  };

  const toggleAutoSkipIfComodatoLaunched = () => {
    const next = !settings.autoSkipIfComodatoLaunched;
    setSettings((prev) => ({ ...prev, autoSkipIfComodatoLaunched: next }));
    storage.setUiSettings({ autoSkipIfComodatoLaunched: next });
  };

  const toggleSkipResetOnu = () => {
    const next = !settings.skipResetOnu;
    setSettings((prev) => ({ ...prev, skipResetOnu: next }));
    storage.setUiSettings({ skipResetOnu: next });
  };

  return (
    <div className="popup-container popup-vars">
      <div className="popup-header">
        <h1>Nexus SGP Configurações</h1>
      </div>

      {/* CATEGORIA: GERAL */}
      <div className="setting-group">
        <span className="setting-label">⚙️ Geral</span>
        <div
          className={`setting-control master-control ${!settings.isMasterEnabled ? "disabled" : ""} popup-settings-list`}
        >
          <div className="popup-settings-row">
            <div className="popup-settings-info-col">
              <span
                className={`popup-title-text ${settings.isMasterEnabled ? "active" : "inactive"}`}
              >
                {settings.isMasterEnabled
                  ? "Extensão Ativa"
                  : "Extensão Desativada"}
              </span>
              <span className="popup-subtitle-text">
                {settings.isMasterEnabled
                  ? "Sidebar e Automação disponíveis"
                  : "100% oculto"}
              </span>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={settings.isMasterEnabled}
                onChange={toggleMasterEnabled}
              />
              <span className="slider"></span>
            </label>
          </div>

          <div className="popup-settings-row-divider">
            <div className="popup-settings-info-col">
              <span
                className={`popup-status-text ${settings.isEnabled ? "enabled" : "disabled"}`}
              >
                {settings.isEnabled ? "Automação Rodando" : "Automação Parada"}
              </span>
              <span className="popup-desc-text">Cliques e preenchimento</span>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={settings.isEnabled}
                onChange={toggleEnabled}
              />
              <span className="slider"></span>
            </label>
          </div>

          {isDeveloperMode && (
            <div className="popup-settings-row-divider">
              <div className="popup-settings-info-col">
                <span
                  className={`popup-status-text ${settings.isFullyAutomatic ? "enabled" : "disabled"}`}
                >
                  {settings.isFullyAutomatic
                    ? "Automação Total"
                    : "Automação Manual"}
                </span>
                <span className="popup-desc-text">
                  Mãos Livres (100% Automático)
                </span>
              </div>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={settings.isFullyAutomatic}
                  onChange={toggleFullyAutomatic}
                />
                <span className="slider"></span>
              </label>
            </div>
          )}
        </div>
      </div>

      {/* CATEGORIA: MIGRAÇÃO */}
      <div
        className={`setting-group ${!settings.isMasterEnabled ? "disabled-context" : ""}`}
      >
        <span className="setting-label">🚀 Migração</span>
        <div className="setting-control popup-settings-list">
          {/* Opções de Visibilidade de Migração */}
          <div className="popup-settings-row">
            <span className="popup-item-label">Mostrar Etapas</span>
            <input
              type="checkbox"
              checked={settings.isStepsVisible}
              onChange={toggleSteps}
              className="popup-checkbox"
            />
          </div>
          <div className="popup-settings-row-divider">
            <span className="popup-item-label">Mostrar Status/Tela</span>
            <input
              type="checkbox"
              checked={settings.isStatusVisible}
              onChange={toggleStatus}
              className="popup-checkbox"
            />
          </div>
          <div className="popup-settings-row-divider">
            <span className="popup-item-label">Mostrar Dados Coletados</span>
            <input
              type="checkbox"
              checked={settings.showDataPreview}
              onChange={toggleDataPreview}
              className="popup-checkbox"
            />
          </div>
          <div className="popup-settings-row-divider">
            <span className="popup-item-label">Desativar Alerta OLT Alto</span>
            <input
              type="checkbox"
              checked={settings.disableOltAltoAlert}
              onChange={toggleOltAltoAlert}
              className="popup-checkbox"
            />
          </div>
          <div className="popup-settings-row-divider">
            <span className="popup-item-label">
              Pular Reset ONU (Fiberhome)
            </span>
            <input
              type="checkbox"
              checked={settings.skipResetOnu !== false}
              onChange={toggleSkipResetOnu}
              className="popup-checkbox"
            />
          </div>

          {isDeveloperMode && (
            <>
              <div className="popup-settings-row-divider">
                <span className="popup-item-label-advanced">
                  Mostrar Meta Diária
                </span>
                <input
                  type="checkbox"
                  checked={settings.showWorkPace}
                  onChange={async () => {
                    const next = !settings.showWorkPace;
                    setSettings((prev) => ({ ...prev, showWorkPace: next }));
                    await storage.setUiSettings({ showWorkPace: next });
                  }}
                  className="popup-checkbox"
                />
              </div>

              {/* Opções Avançadas de Automação */}
              <div className="popup-settings-row-divider">
                <span className="popup-item-label-advanced">
                  Desativar Timer 2s (Auto)
                </span>
                <input
                  type="checkbox"
                  checked={settings.disableAutoStartTimer}
                  onChange={toggleAutoTimer}
                  className="popup-checkbox"
                />
              </div>
              <div className="popup-settings-row-divider">
                <span className="popup-item-label-advanced">
                  Próximo da Fila Auto
                </span>
                <input
                  type="checkbox"
                  checked={settings.autoNextInQueue}
                  onChange={toggleAutoNext}
                  className="popup-checkbox"
                />
              </div>
              <div className="popup-settings-row-divider">
                <span className="popup-item-label-advanced">
                  Pular Offline/Migrado Auto
                </span>
                <input
                  type="checkbox"
                  checked={settings.autoSkipOfflineAndMigrated}
                  onChange={toggleAutoSkip}
                  className="popup-checkbox"
                />
              </div>
              <div className="popup-settings-row-divider">
                <span className="popup-item-label-advanced">
                  Confirmação Automática
                </span>
                <input
                  type="checkbox"
                  checked={settings.autoConfirm}
                  onChange={toggleAutoConfirm}
                  className="popup-checkbox"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* CATEGORIA: COMODATO */}
      <div
        className={`setting-group ${!settings.isMasterEnabled ? "disabled-context" : ""}`}
      >
        <span className="setting-label">📦 Comodato</span>
        <div className="setting-control popup-settings-list">
          <div className="popup-settings-row">
            <span className="popup-item-label">
              Pular Comodato Concluído Auto
            </span>
            <input
              type="checkbox"
              checked={settings.autoSkipCompletedComodato}
              onChange={toggleAutoSkipCompletedComodato}
              className="popup-checkbox"
            />
          </div>
          <div className="popup-settings-row popup-settings-row-divider">
            <span className="popup-item-label">
              Pular se já Lançado ao Entrar
            </span>
            <input
              type="checkbox"
              checked={settings.autoSkipIfComodatoLaunched}
              onChange={toggleAutoSkipIfComodatoLaunched}
              className="popup-checkbox"
            />
          </div>
        </div>
      </div>

      {/* CATEGORIA: SERVIÇOS */}
      <div
        className={`setting-group ${!settings.isMasterEnabled ? "disabled-context" : ""}`}
      >
        <span className="setting-label">🛠️ Serviços</span>
        <div className="setting-control popup-settings-list">
          <div
            style={{
              fontSize: "11px",
              color: "var(--sgp-text-muted)",
              fontStyle: "italic",
              padding: "8px",
            }}
          >
            Sem opções disponíveis no momento.
          </div>
        </div>
      </div>

      {/* CATEGORIA: INTERFACE */}
      <div
        className={`setting-group ${!settings.isMasterEnabled ? "disabled-context" : ""}`}
      >
        <span className="setting-label">🎨 Interface</span>
        <div className="setting-control popup-settings-list">
          {/* Largura da Sidebar */}
          <div
            className="popup-settings-row"
            style={{
              flexDirection: "column",
              alignItems: "stretch",
              gap: "8px",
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
              <span className="popup-item-label" style={{ fontWeight: "bold" }}>
                Largura da Sidebar
              </span>
              <span
                className="popup-desc-text"
                style={{
                  color: "var(--sgp-accent)",
                  fontWeight: "bold",
                  fontSize: "12px",
                }}
              >
                {settings.sidebarWidth === "compact"
                  ? "300px"
                  : settings.sidebarWidth === "expanded"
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
                settings.sidebarWidth === "compact"
                  ? 0
                  : settings.sidebarWidth === "expanded"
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
                const val = map[idx];
                setSettings((prev) => ({ ...prev, sidebarWidth: val }));
                await storage.setUiSettings({ sidebarWidth: val });
              }}
              style={{ width: "100%", margin: "4px 0" }}
            />
            <div
              className="setting-info"
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "10px",
                color: "var(--sgp-text-muted)",
              }}
            >
              <span>Compacto 300px</span>
              <span>Padrão 350px</span>
              <span>Expandido 400px</span>
            </div>
          </div>

          <div
            className="popup-settings-row popup-settings-row-divider"
            style={{
              flexDirection: "column",
              alignItems: "stretch",
              gap: "8px",
              padding: "8px",
              paddingTop: "12px",
            }}
          >
            <span
              className="popup-item-label"
              style={{ fontSize: "12px", fontWeight: "bold" }}
            >
              Opacidade da Sidebar
            </span>
            <input
              type="range"
              min="0.3"
              max="1"
              step="0.05"
              value={settings.opacity}
              onChange={(e) => updateOpacity(parseFloat(e.target.value))}
              style={{ width: "100%", margin: "4px 0" }}
            />
            <div
              className="setting-info"
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "10px",
                color: "var(--sgp-text-muted)",
              }}
            >
              <span>Transparente</span>
              <span style={{ color: "var(--sgp-accent)", fontWeight: "bold" }}>
                {Math.round(settings.opacity * 100)}%
              </span>
              <span>Sólido</span>
            </div>
          </div>
        </div>
      </div>

      <div onClick={handleVersionClick} className="version-footer">
        Nexus SGP v1.0.0 {isDeveloperMode && "🛠️"}
      </div>
    </div>
  );
}

export default App;
