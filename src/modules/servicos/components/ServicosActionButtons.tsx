import React from 'react';

interface ServicosActionButtonsProps {
  isRunning: boolean;
  pauseAutomation: () => void;
  startAutomation: (contractId: string, services: string[]) => void;
  resetAutomation: () => void;
  contractId: string;
  selectedServices: string[];
  logsLength: number;
}

export const ServicosActionButtons: React.FC<ServicosActionButtonsProps> = ({
  isRunning,
  pauseAutomation,
  startAutomation,
  resetAutomation,
  contractId,
  selectedServices,
  logsLength,
}) => {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      {isRunning ? (
        <button
          className="sgp-btn"
          style={{
            padding: "10px",
            fontSize: "0.72rem",
            fontWeight: "bold",
            background: "#f38ba8",
            color: "#11111b",
            borderRadius: "6px",
            cursor: "pointer",
            border: "none",
            width: "100%",
          }}
          onClick={pauseAutomation}
        >
          ⏸ Pausar Automação
        </button>
      ) : (
        <button
          className="sgp-btn pulsing-btn-accent"
          style={{
            padding: "10px",
            fontSize: "0.72rem",
            fontWeight: "bold",
            background: "linear-gradient(90deg, #62b6cb 0%, #358f9f 100%)",
            color: "#000",
            borderRadius: "6px",
            cursor: "pointer",
            border: "none",
            width: "100%",
            boxShadow: "0 4px 15px rgba(98, 182, 203, 0.3)",
          }}
          onClick={() => startAutomation(contractId, selectedServices)}
        >
          🚀 Lançar Serviços em Lote
        </button>
      )}

      {!isRunning && logsLength > 0 && (
        <button
          className="sgp-btn sgp-btn-secondary"
          style={{ padding: "6px", fontSize: "0.65rem" }}
          onClick={resetAutomation}
        >
          Limpar Histórico / Reset
        </button>
      )}
    </div>
  );
};
