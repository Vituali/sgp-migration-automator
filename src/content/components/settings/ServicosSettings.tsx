import { useState } from "react";

export const ServicosSettings: React.FC = () => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="setting-group" style={{ marginBottom: "0" }}>
      <div
        onClick={() => setExpanded((p) => !p)}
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
            color: "rgba(255, 255, 255, 0.8)",
            fontWeight: "bold",
          }}
        >
          🛠️ Serviços
        </span>
        <span
          style={{
            fontSize: "0.65rem",
            color: "var(--sgp-text-muted)",
            transform: expanded ? "rotate(180deg)" : "none",
            transition: "transform 0.2s ease",
          }}
        >
          ▼
        </span>
      </div>
      {expanded && (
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
  );
};
