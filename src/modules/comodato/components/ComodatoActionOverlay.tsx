import type React from "react";
import { Icon } from "../../../lib/Icon";

interface ComodatoActionOverlayProps {
  screen: string;
  selectedLabel: string;
  onFill: () => void;
  onSave: () => void;
}

export const ComodatoActionOverlay: React.FC<ComodatoActionOverlayProps> = ({
  screen,
  selectedLabel,
  onFill,
  onSave,
}) => {
  if (screen !== "comodato_add") return null;

  return (
    <div className="sgp-card sgp-comodato-action-card animate-fade">
      <h4>
        <Icon name="⚡" size={16} /> AÇÃO DISPONÍVEL
      </h4>
      <p className="sgp-comodato-action-desc">
        Preencher formulário para <b>{selectedLabel}</b>
      </p>
      <div className="sgp-flex-row-gap-8">
        <button
          className="sgp-btn sgp-btn-success sgp-comodato-btn-full"
          onClick={onFill}
        >
          <Icon name="🚀" size={16} /> Preencher
        </button>
        <button
          className="sgp-btn sgp-btn-primary sgp-comodato-btn-full"
          onClick={onSave}
        >
          <Icon name="💾" size={16} /> Salvar
        </button>
      </div>
    </div>
  );
};
