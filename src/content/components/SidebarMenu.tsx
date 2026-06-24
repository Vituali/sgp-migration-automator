import React from "react";
import { storage } from "../../lib/storage";

interface SidebarMenuProps {
  setWorkMode: (
    mode: "menu" | "migration" | "comodato" | "servicos" | "migration_sva"
  ) => void;
}

export const SidebarMenu: React.FC<SidebarMenuProps> = ({ setWorkMode }) => (
  <div className="sgp-menu sgp-menu-container animate-fade">
    <div className="sgp-menu-header">
      <h3>NEXUS SGP</h3>
      <p>Selecione o módulo de trabalho</p>
    </div>
    <div className="sgp-menu-list">
      <button
        className="sgp-btn sgp-menu-btn-large primary"
        onClick={async () => {
          setWorkMode("migration");
          await storage.setUiSettings({ currentMode: "migration" });
        }}
      >
        <span className="sgp-menu-btn-large-icon">🚀</span> Migração de Login
        (.35 ➔ .53)
      </button>
      <button
        className="sgp-btn sgp-menu-btn-large secondary"
        onClick={async () => {
          setWorkMode("comodato");
          await storage.setUiSettings({ currentMode: "comodato" });
        }}
      >
        <span className="sgp-menu-btn-large-icon">📦</span> Módulo de Comodato
      </button>
      <button
        className="sgp-btn sgp-menu-btn-large tertiary"
        style={{
          background:
            "linear-gradient(135deg, rgba(98,182,203,0.15) 0%, rgba(53,143,159,0.15) 100%)",
          border: "1px solid rgba(98,182,203,0.3)",
          color: "#fff",
          marginTop: "8px",
        }}
        onClick={async () => {
          setWorkMode("servicos");
          await storage.setUiSettings({ currentMode: "servicos" });
        }}
      >
        <span className="sgp-menu-btn-large-icon">🌐</span> Módulo de Serviços
        Digitais
      </button>
      <button
        className="sgp-btn sgp-menu-btn-large primary"
        style={{
          background:
            "linear-gradient(135deg, rgba(235,94,40,0.15) 0%, rgba(242,100,25,0.15) 100%)",
          border: "1px solid rgba(235,94,40,0.3)",
          color: "#fff",
          marginTop: "8px",
        }}
        onClick={async () => {
          setWorkMode("migration_sva");
          await storage.setUiSettings({ currentMode: "migration_sva" });
        }}
      >
        <span className="sgp-menu-btn-large-icon">🧪</span> Migração + SVA
      </button>
    </div>
    <div className="sgp-menu-hint-box">
      💡 Você pode alternar entre os módulos a qualquer momento através do menu.
    </div>
  </div>
);
