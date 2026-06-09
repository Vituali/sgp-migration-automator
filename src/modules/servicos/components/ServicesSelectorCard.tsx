import React from 'react';

interface ServicesSelectorCardProps {
  selectedServices: string[];
  AVAILABLE_SERVICES: { id: string; label: string; price: string }[];
  applyPreset: (presetType: "combo_600" | "combo_920" | "none") => void;
  handleToggleService: (id: string) => void;
  isRunning: boolean;
}

export const ServicesSelectorCard: React.FC<ServicesSelectorCardProps> = ({
  selectedServices,
  AVAILABLE_SERVICES,
  applyPreset,
  handleToggleService,
  isRunning,
}) => {
  if (isRunning) return null;

  return (
    <div
      className="sgp-card"
      style={{
        padding: "12px",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <span
          style={{
            fontSize: "0.68rem",
            fontWeight: "bold",
            color: "rgba(255,255,255,0.7)",
            textTransform: "uppercase",
          }}
        >
          Serviços Digitais a Lançar
        </span>
        <span
          style={{ fontSize: "0.62rem", color: "rgba(255,255,255,0.4)" }}
        >
          {selectedServices.length} selecionado(s)
        </span>
      </div>

      {/* Presets rápidos */}
      <div style={{ display: "flex", gap: "6px", margin: "4px 0" }}>
        <button
          className="sgp-btn"
          style={{
            flex: 1,
            padding: "4px",
            fontSize: "0.6rem",
            background: "rgba(255,255,255,0.05)",
            color: "#fff",
            border: "1px solid rgba(255,255,255,0.05)",
          }}
          onClick={() => applyPreset("combo_600")}
        >
          🚀 Combo 600 (3)
        </button>
        <button
          className="sgp-btn"
          style={{
            flex: 1,
            padding: "4px",
            fontSize: "0.6rem",
            background: "rgba(255,255,255,0.05)",
            color: "#fff",
            border: "1px solid rgba(255,255,255,0.05)",
          }}
          onClick={() => applyPreset("combo_920")}
        >
          👑 Combo 920 (5)
        </button>
        <button
          className="sgp-btn"
          style={{
            flex: 0.8,
            padding: "4px",
            fontSize: "0.6rem",
            background: "rgba(243,139,168,0.1)",
            color: "#f38ba8",
            border: "1px solid rgba(243,139,168,0.1)",
          }}
          onClick={() => applyPreset("none")}
        >
          Limpar
        </button>
      </div>

      {/* Grade de opções de Serviços */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "6px",
          maxHeight: "160px",
          overflowY: "auto",
          paddingRight: "4px",
        }}
      >
        {AVAILABLE_SERVICES.map((service) => {
          const checked = selectedServices.includes(service.id);
          return (
            <div
              key={service.id}
              onClick={() => handleToggleService(service.id)}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "8px 10px",
                borderRadius: "6px",
                backgroundColor: checked
                  ? "rgba(98, 182, 203, 0.1)"
                  : "rgba(255,255,255,0.02)",
                border: `1px solid ${checked ? "rgba(98, 182, 203, 0.3)" : "rgba(255,255,255,0.05)"}`,
                cursor: "pointer",
                transition: "all 0.2s ease",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => {}} // Tratado no div principal
                  style={{ cursor: "pointer" }}
                />
                <span
                  style={{
                    fontSize: "0.7rem",
                    color: checked ? "#fff" : "rgba(255,255,255,0.8)",
                  }}
                >
                  {service.label}
                </span>
              </div>
              <span
                style={{
                  fontSize: "0.62rem",
                  color: checked
                    ? "var(--sgp-accent, #62b6cb)"
                    : "rgba(255,255,255,0.4)",
                  fontWeight: "bold",
                }}
              >
                {service.price}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
