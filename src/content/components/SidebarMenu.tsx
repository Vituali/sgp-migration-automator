import { memo } from "react";
import { Icon } from "../../lib/Icon";
import { storage } from "../../lib/storage";

interface SidebarMenuProps {
  setWorkMode: (mode: "menu" | "migration" | "comodato" | "servicos") => void;
}

export const SidebarMenu = memo<SidebarMenuProps>(({ setWorkMode }) => (
  <div className="sgp-menu sgp-menu-container animate-fade">
    <div className="sgp-menu-header">
      <h3>NEXUS SGP</h3>
      <p>Selecione o módulo de trabalho</p>
    </div>
    <div className="sgp-menu-list">
      <button
        type="button"
        className="sgp-btn sgp-menu-btn-large primary"
        onClick={async () => {
          setWorkMode("migration");
          await storage.setUiSettings({ currentMode: "migration" });
        }}
      >
        <span className="sgp-menu-btn-large-icon">
          <Icon name="🚀" size={20} />
        </span>{" "}
        Migração de Login (.35 ➔ .53)
      </button>
      <button
        type="button"
        className="sgp-btn sgp-menu-btn-large secondary"
        onClick={async () => {
          setWorkMode("comodato");
          await storage.setUiSettings({ currentMode: "comodato" });
        }}
      >
        <span className="sgp-menu-btn-large-icon">
          <Icon name="📦" size={20} />
        </span>{" "}
        Módulo de Comodato
      </button>
      <button
        type="button"
        className="sgp-btn sgp-menu-btn-large tertiary sgp-mt-8"
        style={{
          background:
            "linear-gradient(135deg, rgba(8,145,178,0.15) 0%, rgba(6,182,212,0.15) 100%)",
          border: "1px solid rgba(8,145,178,0.3)",
          color: "#fff",
        }}
        onClick={async () => {
          setWorkMode("servicos");
          await storage.setUiSettings({ currentMode: "servicos" });
        }}
      >
        <span className="sgp-menu-btn-large-icon">
          <Icon name="🌐" size={20} />
        </span>{" "}
        Módulo de Serviços Digitais
      </button>
    </div>
    <div className="sgp-menu-hint-box">
      <Icon name="💡" /> Você pode alternar entre os módulos a qualquer momento
      através do menu.
    </div>
  </div>
));
