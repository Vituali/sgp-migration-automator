import React from "react";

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
    <div
      className="sgp-card animate-fade"
      style={{
        padding: "16px 12px",
        border: "1px solid var(--sgp-success)",
        marginTop: 16,
      }}
    >
      <h4
        style={{
          margin: "0 0 12px 0",
          fontSize: "0.9rem",
          color: "var(--sgp-success)",
        }}
      >
        ⚡ AÇÃO DISPONÍVEL
      </h4>
      <p style={{ fontSize: "0.8rem", opacity: 0.8, marginBottom: 12 }}>
        Preencher formulário para <b>{selectedLabel}</b>
      </p>
      <div style={{ display: "flex", gap: "8px" }}>
        <button
          className="sgp-btn sgp-btn-success"
          onClick={onFill}
          style={{
            flex: 1,
            padding: "12px",
            fontSize: "0.95rem",
            fontWeight: "bold",
          }}
        >
          🚀 Preencher
        </button>
        <button
          className="sgp-btn sgp-btn-primary"
          onClick={onSave}
          style={{
            flex: 1,
            padding: "12px",
            fontSize: "0.95rem",
            fontWeight: "bold",
          }}
        >
          💾 Salvar
        </button>
      </div>
    </div>
  );
};
