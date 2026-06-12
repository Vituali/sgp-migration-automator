import React, { useState } from "react";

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
        bg: "rgba(137, 180, 250, 0.12)",
        border: "rgba(137, 180, 250, 0.3)",
        text: "#89b4fa", // Catppuccin Blue
        brand: "NOKIA",
      };
    }
    if (id === "nbel") {
      return {
        bg: "rgba(203, 166, 247, 0.12)",
        border: "rgba(203, 166, 247, 0.3)",
        text: "#cba6f7", // Catppuccin Mauve
        brand: "CALIX",
      };
    }
    if (id.startsWith("fiberhome")) {
      return {
        bg: "rgba(166, 227, 161, 0.12)",
        border: "rgba(166, 227, 161, 0.3)",
        text: "#a6e3a1", // Catppuccin Green
        brand: "FIBER",
      };
    }

    return {
      bg: "rgba(245, 194, 231, 0.12)",
      border: "rgba(245, 194, 231, 0.3)",
      text: "#f5c2e7", // Catppuccin Pink
      brand: "EQUIP",
    };
  };

  const brand = getBrandStyle(selectedOption);

  const handleSelect = (id: string) => {
    onSelectOption(id);
    setIsExpanded(false);
  };

  return (
    <div style={{ marginBottom: "16px" }} className="animate-fade">
      {/* Cabeçalho com título e controle de fechar (se expandido) */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "8px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <h4
            style={{
              margin: 0,
              fontSize: "0.85rem",
              color: "var(--sgp-text-muted)",
              fontWeight: "600",
            }}
          >
            1. Tipo de Equipamento
          </h4>
          {onFindSuggestion && window.location.host.includes("35") && (
            <button
              type="button"
              onClick={onFindSuggestion}
              disabled={isSearchingSuggestion}
              style={{
                background: isSearchingSuggestion
                  ? "rgba(255, 255, 255, 0.05)"
                  : "rgba(249, 226, 175, 0.08)",
                border: isSearchingSuggestion
                  ? "1px solid rgba(255, 255, 255, 0.1)"
                  : "1px solid rgba(249, 226, 175, 0.2)",
                color: isSearchingSuggestion
                  ? "var(--sgp-text-muted)"
                  : "#f9e2af",
                fontSize: "0.62rem",
                cursor: isSearchingSuggestion ? "not-allowed" : "pointer",
                padding: "2px 6px",
                borderRadius: "4px",
                fontWeight: "bold",
                display: "flex",
                alignItems: "center",
                gap: "2px",
                transition: "all 0.15s ease",
                opacity: isSearchingSuggestion ? 0.6 : 1,
              }}
              className={isSearchingSuggestion ? "" : "sgp-btn-hover-opacity"}
              title="Vasculhar histórico e contratos em busca de palpite"
            >
              {isSearchingSuggestion ? (
                <>⏳ Analisando...</>
              ) : (
                <>🔍 Buscar Palpite</>
              )}
            </button>
          )}
        </div>
        {isExpanded && selectedOpt && (
          <button
            type="button"
            onClick={() => setIsExpanded(false)}
            style={{
              background: "none",
              border: "none",
              color: "var(--sgp-accent)",
              fontSize: "0.75rem",
              cursor: "pointer",
              padding: "2px 6px",
              opacity: 0.8,
            }}
            className="sgp-btn-hover-opacity"
          >
            Recolher ✕
          </button>
        )}
      </div>

      {suggestedEquipment && !isSearchingSuggestion && (
        <div
          className="animate-fade"
          style={{
            background: "rgba(249, 226, 175, 0.06)",
            border: "1px solid rgba(249, 226, 175, 0.2)",
            borderRadius: "8px",
            padding: "10px 12px",
            marginBottom: "12px",
            fontSize: "0.72rem",
            color: "#f9e2af",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.05)",
          }}
        >
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: "2px",
            }}
          >
            <span
              style={{
                fontWeight: "bold",
                display: "flex",
                alignItems: "center",
                gap: "4px",
              }}
            >
              💡 Palpite do Sistema
            </span>
            <span style={{ opacity: 0.85 }}>
              ONU <b>{suggestedEquipment.serial}</b> desvinculada recentemente.
              Sugerimos selecionar: <b>{suggestedEquipment.label}</b>.
            </span>
          </div>
          {selectedOption !== suggestedEquipment.id && (
            <button
              type="button"
              className="sgp-btn sgp-btn-success"
              style={{
                width: "auto",
                padding: "4px 8px",
                fontSize: "0.65rem",
                fontWeight: "bold",
                whiteSpace: "nowrap",
                background: "rgba(166, 227, 161, 0.15)",
                border: "1px solid rgba(166, 227, 161, 0.3)",
                color: "#a6e3a1",
              }}
              onClick={() => onSelectOption(suggestedEquipment.id)}
            >
              🎯 1. Usar Palpite
            </button>
          )}
        </div>
      )}

      {/* Visão 1: Colapsado (Design Glassmorphic Premium) */}
      {!isExpanded && selectedOpt ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "10px 12px",
            background: "rgba(255, 255, 255, 0.02)",
            border: "1px solid var(--sgp-border)",
            borderRadius: "var(--sgp-radius-md, 8px)",
            backdropFilter: "blur(4px)",
            transition: "all 0.2s ease",
          }}
          className="sgp-glass-card-hover"
        >
          {/* Badge de Marca e Nome do Equipamento */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span
              style={{
                display: "inline-block",
                padding: "3px 8px",
                fontSize: "0.65rem",
                fontWeight: "bold",
                borderRadius: "4px",
                background: brand.bg,
                border: `1px solid ${brand.border}`,
                color: brand.text,
                letterSpacing: "0.5px",
              }}
            >
              {brand.brand}
            </span>
            <span
              style={{
                fontSize: "0.82rem",
                fontWeight: "500",
                color: "var(--sgp-text-bold)",
              }}
            >
              {selectedOpt.label}
            </span>
          </div>

          {/* Botão de Alteração */}
          <button
            type="button"
            className="sgp-btn"
            style={{
              width: "auto",
              padding: "4px 8px",
              fontSize: "0.72rem",
              background: "rgba(137, 180, 250, 0.08)",
              border: "1px solid rgba(137, 180, 250, 0.2)",
              color: "var(--sgp-accent)",
              borderRadius: "6px",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "4px",
            }}
            onClick={() => setIsExpanded(true)}
          >
            ✏️ Alterar
          </button>
        </div>
      ) : (
        /* Visão 2: Expandido (Lista Completa) */
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            padding: "10px",
            background: "rgba(255, 255, 255, 0.01)",
            border: "1px solid rgba(255, 255, 255, 0.05)",
            borderRadius: "var(--sgp-radius-md, 8px)",
            animation: "fadeIn 0.2s ease-out",
          }}
        >
          {options.map((opt) => {
            const optBrand = getBrandStyle(opt.id);
            const isSelected = selectedOption === opt.id;

            return (
              <button
                key={opt.id}
                type="button"
                className={`sgp-btn ${isSelected ? "sgp-btn-primary" : "sgp-btn-secondary"}`}
                style={{
                  textAlign: "left",
                  padding: "8px 12px",
                  fontSize: "0.8rem",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  border: isSelected
                    ? "1px solid var(--sgp-accent)"
                    : "1px solid rgba(255, 255, 255, 0.06)",
                  background: isSelected
                    ? "rgba(137, 180, 250, 0.15)"
                    : "rgba(255, 255, 255, 0.03)",
                  transition: "all 0.15s ease",
                }}
                onClick={() => handleSelect(opt.id)}
              >
                <span>{opt.label}</span>
                <span
                  style={{
                    fontSize: "0.62rem",
                    fontWeight: "bold",
                    padding: "2px 6px",
                    borderRadius: "4px",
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
