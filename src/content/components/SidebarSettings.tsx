import React, { useState } from "react";
import { storage } from "../../lib/storage";

import type { UseSidebarSettings } from "../hooks/useSidebarSettings";

interface SidebarSettingsProps {
  showSettings: boolean;
  setShowSettings: (val: boolean) => void;
  toggleSimulation: () => void;
  isDeveloperMode: boolean;
  settings: UseSidebarSettings;
}

export const SidebarSettings: React.FC<SidebarSettingsProps> = ({
  showSettings,
  setShowSettings,
  toggleSimulation,
  isDeveloperMode,
  settings: {
    isSimulationMode,
    disableOltAltoAlert,
    setDisableOltAltoAlert,
    showDataPreview,
    setShowDataPreview,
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
    sidebarWidth,
    setSidebarWidth,
  },
}) => {
  const [expandedCategories, setExpandedCategories] = useState<
    Record<string, boolean>
  >({
    geral: false,
    migracao: false,
    automacao: false,
    comodato: false,
    interface: false,
    servicos: false,
  });

  if (!showSettings) return null;

  const toggleCategory = (cat: string) => {
    setExpandedCategories((prev: Record<string, boolean>) => ({
      ...prev,
      [cat]: !prev[cat],
    }));
  };

  const renderHeader = (label: string, catKey: string, isAccent = false) => {
    const isExpanded = expandedCategories[catKey];
    return (
      <div
        onClick={() => toggleCategory(catKey)}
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
            color: isAccent ? "var(--sgp-accent)" : "rgba(255, 255, 255, 0.8)",
            fontWeight: "bold",
          }}
        >
          {label}
        </span>
        <span
          style={{
            fontSize: "0.65rem",
            color: "var(--sgp-text-muted)",
            transform: isExpanded ? "rotate(180deg)" : "none",
            transition: "transform 0.2s ease",
          }}
        >
          ▼
        </span>
      </div>
    );
  };

  return (
    <div
      className="animate-fade sgp-settings-panel"
      style={{
        maxHeight: "75vh",
        overflowY: "auto",
        scrollbarWidth: "thin",
        borderBottom: "1px solid var(--sgp-border)",
        boxShadow: "0 10px 20px rgba(0,0,0,0.3)",
      }}
    >
      {/* Header do Painel */}
      <div
        className="popup-settings-row"
        style={{
          borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
          paddingBottom: "8px",
          marginBottom: "12px",
        }}
      >
        <span
          className="sgp-settings-header-label"
          style={{
            fontSize: "0.75rem",
            fontWeight: "bold",
            letterSpacing: "0.5px",
            color: "var(--sgp-accent)",
          }}
        >
          ⚙️ CONFIGURAÇÕES DA SIDEBAR
        </span>
        <button
          onClick={() => setShowSettings(false)}
          className="sgp-settings-close-btn"
          style={{
            padding: "4px 10px",
            fontSize: "0.7rem",
          }}
        >
          Fechar
        </button>
      </div>

      {/* CATEGORIA: GERAL */}
      <div className="setting-group" style={{ marginBottom: "8px" }}>
        {renderHeader("⚙️ Geral", "geral")}
        {expandedCategories.geral && (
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

      {/* CATEGORIA: MIGRAÇÃO */}
      <div className="setting-group" style={{ marginBottom: "8px" }}>
        {renderHeader("🚀 Migração", "migracao")}
        {expandedCategories.migracao && (
          <div
            className="setting-control popup-settings-list animate-fade"
            style={{ padding: "10px", marginTop: "4px", marginBottom: "8px" }}
          >
            {/* Opção 1: Mostrar Prévia de Dados */}
            <div className="popup-settings-row">
              <div className="popup-settings-info-col">
                <span
                  className="popup-title-text"
                  style={{ fontSize: "0.8rem" }}
                >
                  Mostrar Prévia de Dados
                </span>
                <span
                  className="popup-desc-text"
                  style={{ fontSize: "0.65rem" }}
                >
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

            {/* Opção 2: Desativar Alerta OLT Nokia */}
            <div
              className="popup-settings-row popup-settings-row-divider"
              style={{ paddingTop: "10px", marginTop: "4px" }}
            >
              <div className="popup-settings-info-col">
                <span
                  className="popup-title-text"
                  style={{ fontSize: "0.8rem" }}
                >
                  Silenciar OLT Nokia Alto
                </span>
                <span
                  className="popup-desc-text"
                  style={{ fontSize: "0.65rem" }}
                >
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

            {/* Opção 3: Pular Reset ONU */}
            <div
              className="popup-settings-row popup-settings-row-divider"
              style={{ paddingTop: "10px", marginTop: "4px" }}
            >
              <div className="popup-settings-info-col">
                <span
                  className="popup-title-text"
                  style={{ fontSize: "0.8rem" }}
                >
                  Pular Reset ONU
                </span>
                <span
                  className="popup-desc-text"
                  style={{ fontSize: "0.65rem" }}
                >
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

            {/* Opção 4: Mostrar Meta Diária (Developer Mode) */}
            {isDeveloperMode && (
              <div
                className="popup-settings-row popup-settings-row-divider"
                style={{ paddingTop: "10px", marginTop: "4px" }}
              >
                <div className="popup-settings-info-col">
                  <span
                    className="popup-title-text"
                    style={{ fontSize: "0.8rem", color: "var(--sgp-accent)" }}
                  >
                    Mostrar Meta Diária
                  </span>
                  <span
                    className="popup-desc-text"
                    style={{ fontSize: "0.65rem" }}
                  >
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

      {/* CATEGORIA: MÃOS LIVRES / AUTOMAÇÃO AVANÇADA (Developer Mode) */}
      {isDeveloperMode && (
        <div className="setting-group" style={{ marginBottom: "8px" }}>
          {renderHeader("🤖 Automação Avançada", "automacao", true)}
          {expandedCategories.automacao && (
            <div
              className="setting-control popup-settings-list animate-fade"
              style={{
                padding: "10px",
                borderColor: "rgba(244, 63, 94, 0.3)",
                marginTop: "4px",
                marginBottom: "8px",
              }}
            >
              {/* Opção 1: Automação Total */}
              <div className="popup-settings-row">
                <div className="popup-settings-info-col">
                  <span
                    className="popup-title-text"
                    style={{
                      fontSize: "0.8rem",
                      color: "var(--sgp-error)",
                      fontWeight: "bold",
                    }}
                  >
                    Automação Total (Mãos Livres)
                  </span>
                  <span
                    className="popup-desc-text"
                    style={{ fontSize: "0.65rem" }}
                  >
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

              {/* Opção 2: Desativar Timer 2s */}
              <div
                className="popup-settings-row popup-settings-row-divider"
                style={{ paddingTop: "10px", marginTop: "4px" }}
              >
                <div className="popup-settings-info-col">
                  <span
                    className="popup-title-text"
                    style={{ fontSize: "0.8rem" }}
                  >
                    Desativar Timer 2s Auto
                  </span>
                  <span
                    className="popup-desc-text"
                    style={{ fontSize: "0.65rem" }}
                  >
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

              {/* Opção 3: Próximo da Fila Auto */}
              <div
                className="popup-settings-row popup-settings-row-divider"
                style={{ paddingTop: "10px", marginTop: "4px" }}
              >
                <div className="popup-settings-info-col">
                  <span
                    className="popup-title-text"
                    style={{ fontSize: "0.8rem" }}
                  >
                    Próximo da Fila Auto
                  </span>
                  <span
                    className="popup-desc-text"
                    style={{ fontSize: "0.65rem" }}
                  >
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

              {/* Opção 4: Confirmação Automática */}
              <div
                className="popup-settings-row popup-settings-row-divider"
                style={{ paddingTop: "10px", marginTop: "4px" }}
              >
                <div className="popup-settings-info-col">
                  <span
                    className="popup-title-text"
                    style={{ fontSize: "0.8rem" }}
                  >
                    Confirmação Automática
                  </span>
                  <span
                    className="popup-desc-text"
                    style={{ fontSize: "0.65rem" }}
                  >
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

              {/* Opção 5: Pular Offline/Migrado */}
              <div
                className="popup-settings-row popup-settings-row-divider"
                style={{ paddingTop: "10px", marginTop: "4px" }}
              >
                <div className="popup-settings-info-col">
                  <span
                    className="popup-title-text"
                    style={{ fontSize: "0.8rem" }}
                  >
                    Pular Offline / Já Migrado
                  </span>
                  <span
                    className="popup-desc-text"
                    style={{ fontSize: "0.65rem" }}
                  >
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
      )}

      {/* CATEGORIA: COMODATO */}
      <div className="setting-group" style={{ marginBottom: "8px" }}>
        {renderHeader("📦 Comodato", "comodato")}
        {expandedCategories.comodato && (
          <div
            className="setting-control popup-settings-list animate-fade"
            style={{ padding: "10px", marginTop: "4px", marginBottom: "8px" }}
          >
            <div className="popup-settings-row">
              <div className="popup-settings-info-col">
                <span
                  className="popup-title-text"
                  style={{ fontSize: "0.8rem" }}
                >
                  Pular Comodato Concluído
                </span>
                <span
                  className="popup-desc-text"
                  style={{ fontSize: "0.65rem" }}
                >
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
          </div>
        )}
      </div>

      {/* CATEGORIA: INTERFACE */}
      <div className="setting-group" style={{ marginBottom: "8px" }}>
        {renderHeader("🎨 Interface", "interface")}
        {expandedCategories.interface && (
          <div
            className="setting-control popup-settings-list animate-fade"
            style={{ padding: "10px", marginTop: "4px", marginBottom: "8px" }}
          >
            <div className="popup-settings-row">
              <div className="popup-settings-info-col">
                <span
                  className="popup-title-text"
                  style={{ fontSize: "0.8rem" }}
                >
                  Largura da Sidebar
                </span>
                <span
                  className="popup-desc-text"
                  style={{ fontSize: "0.65rem" }}
                >
                  Largura compacta, padrão ou expandida
                </span>
              </div>
              <div style={{ display: "flex", gap: "6px" }}>
                <button
                  type="button"
                  className={`sgp-btn ${
                    sidebarWidth === "compact"
                      ? "sgp-btn-primary"
                      : "sgp-btn-secondary"
                  }`}
                  style={{
                    padding: "4px 8px",
                    fontSize: "0.65rem",
                    width: "auto",
                    margin: 0,
                  }}
                  onClick={async () => {
                    setSidebarWidth("compact");
                    await storage.setUiSettings({ sidebarWidth: "compact" });
                  }}
                >
                  Compacto
                </button>
                <button
                  type="button"
                  className={`sgp-btn ${
                    sidebarWidth === "default"
                      ? "sgp-btn-primary"
                      : "sgp-btn-secondary"
                  }`}
                  style={{
                    padding: "4px 8px",
                    fontSize: "0.65rem",
                    width: "auto",
                    margin: 0,
                  }}
                  onClick={async () => {
                    setSidebarWidth("default");
                    await storage.setUiSettings({ sidebarWidth: "default" });
                  }}
                >
                  Padrão
                </button>
                <button
                  type="button"
                  className={`sgp-btn ${
                    sidebarWidth === "expanded"
                      ? "sgp-btn-primary"
                      : "sgp-btn-secondary"
                  }`}
                  style={{
                    padding: "4px 8px",
                    fontSize: "0.65rem",
                    width: "auto",
                    margin: 0,
                  }}
                  onClick={async () => {
                    setSidebarWidth("expanded");
                    await storage.setUiSettings({ sidebarWidth: "expanded" });
                  }}
                >
                  Expandido
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* CATEGORIA: SERVIÇOS */}
      <div className="setting-group" style={{ marginBottom: "0" }}>
        {renderHeader("🛠️ Serviços", "servicos")}
        {expandedCategories.servicos && (
          <div
            className="setting-control animate-fade"
            style={{
              padding: "10px",
              fontSize: "0.7rem",
              color: "var(--sgp-text-muted)",
              fontStyle: "italic",
              textAlign: "center",
              marginTop: "4px",
            }}
          >
            Sem opções disponíveis no momento.
          </div>
        )}
      </div>
    </div>
  );
};
