import type React from "react";
import { useState } from "react";
import { Icon } from "../../../lib/Icon";

interface EquipmentOption {
  id: string;
  label: string;
}

interface EquipmentSelectorProps {
  options: EquipmentOption[];
  selectedOption: string | null;
  onSelectOption: (id: string) => void;
  suggestedEquipment?: { id: string; label: string; serial?: string } | null;
  onFindSuggestion?: () => void;
  isSearchingSuggestion?: boolean;
}

export const EquipmentSelector: React.FC<EquipmentSelectorProps> = ({
  options,
  selectedOption,
  onSelectOption,
  suggestedEquipment,
  onFindSuggestion,
  isSearchingSuggestion = false,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const selectedOpt = options.find((opt) => opt.id === selectedOption);

  // Auxiliar para obter a cor temática do badge de acordo com a marca
  const getBrandStyle = (id: string | null) => {
    if (!id)
      return {
        bg: "rgba(255,255,255,0.05)",
        border: "rgba(255,255,255,0.1)",
        text: "var(--sgp-text-muted)",
        brand: "AUTO",
      };

    if (id.startsWith("alcl")) {
      return {
        bg: "rgba(96, 165, 250, 0.12)",
        border: "rgba(96, 165, 250, 0.3)",
        text: "#60a5fa",
        brand: "NOKIA",
      };
    }
    if (id === "nbel") {
      return {
        bg: "rgba(167, 139, 250, 0.12)",
        border: "rgba(167, 139, 250, 0.3)",
        text: "#a78bfa",
        brand: "CALIX",
      };
    }
    if (id.startsWith("fiberhome")) {
      return {
        bg: "rgba(52, 211, 153, 0.12)",
        border: "rgba(52, 211, 153, 0.3)",
        text: "#34d399",
        brand: "FIBER",
      };
    }

    return {
      bg: "rgba(244, 114, 182, 0.12)",
      border: "rgba(244, 114, 182, 0.3)",
      text: "#f472b6",
      brand: "EQUIP",
    };
  };

  const brand = getBrandStyle(selectedOption);

  const handleSelect = (id: string) => {
    onSelectOption(id);
    setIsExpanded(false);
  };

  return (
    <div className="sgp-equipment-selector animate-fade">
      {/* Cabeçalho com título e controle de fechar (se expandido) */}
      <div className="sgp-equipment-header-row">
        <div className="sgp-equipment-title-area">
          <h4>1. Tipo de Equipamento</h4>
          {onFindSuggestion && window.location.host.includes("35") && (
            <button
              type="button"
              onClick={onFindSuggestion}
              disabled={isSearchingSuggestion}
              className="sgp-equipment-suggestion-btn"
              style={{ opacity: isSearchingSuggestion ? 0.6 : 1 }}
              title="Vasculhar histórico e contratos em busca de palpite"
            >
              {isSearchingSuggestion ? (
                <>
                  <Icon name="⏳" size={14} /> Analisando...
                </>
              ) : (
                <>
                  <Icon name="🔍" size={14} /> Buscar Palpite
                </>
              )}
            </button>
          )}
        </div>
        {isExpanded && selectedOpt && (
          <button
            type="button"
            onClick={() => setIsExpanded(false)}
            className="sgp-equipment-collapse-btn"
          >
            Recolher <Icon name="✕" size={12} />
          </button>
        )}
      </div>

      {suggestedEquipment && !isSearchingSuggestion && (
        <div className="sgp-equipment-suggestion-banner animate-fade">
          <div className="sgp-equipment-suggestion-text">
            <span className="sgp-equipment-suggestion-label">
              <Icon name="💡" size={14} /> Palpite do Sistema
            </span>
            <span className="sgp-equipment-suggestion-desc">
              ONU <b>{suggestedEquipment.serial}</b> desvinculada recentemente.
              Sugerimos selecionar: <b>{suggestedEquipment.label}</b>.
            </span>
          </div>
          {selectedOption !== suggestedEquipment.id && (
            <button
              type="button"
              className="sgp-btn sgp-equipment-use-btn"
              onClick={() => onSelectOption(suggestedEquipment.id)}
            >
              <Icon name="🎯" size={14} /> 1. Usar Palpite
            </button>
          )}
        </div>
      )}

      {/* Visão 1: Colapsado (Design Glassmorphic Premium) */}
      {!isExpanded && selectedOpt ? (
        <div className="sgp-equipment-collapsed sgp-glass-card-hover">
          {/* Badge de Marca e Nome do Equipamento */}
          <div className="sgp-equipment-collapsed-info">
            <span
              className="sgp-equipment-brand-badge"
              style={{
                background: brand.bg,
                border: `1px solid ${brand.border}`,
                color: brand.text,
              }}
            >
              {brand.brand}
            </span>
            <span className="sgp-equipment-name">{selectedOpt.label}</span>
          </div>

          {/* Botão de Alteração */}
          <button
            type="button"
            className="sgp-btn sgp-equipment-change-btn"
            onClick={() => setIsExpanded(true)}
          >
            <Icon name="✏️" size={14} /> Alterar
          </button>
        </div>
      ) : (
        /* Visão 2: Expandido (Lista Completa) */
        <div className="sgp-equipment-list">
          {options.map((opt) => {
            const optBrand = getBrandStyle(opt.id);
            const isSelected = selectedOption === opt.id;

            return (
              <button
                key={opt.id}
                type="button"
                className={`sgp-btn sgp-equipment-option ${isSelected ? "selected" : "unselected"}`}
                onClick={() => handleSelect(opt.id)}
              >
                <span>{opt.label}</span>
                <span
                  className="sgp-equipment-option-brand"
                  style={{
                    background: optBrand.bg,
                    border: `1px solid ${optBrand.border}`,
                    color: optBrand.text,
                  }}
                >
                  {optBrand.brand}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
