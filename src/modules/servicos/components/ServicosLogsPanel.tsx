import React from 'react';

interface ServicosLogsPanelProps {
  logs: string[];
  isRunning: boolean;
}

export const ServicosLogsPanel: React.FC<ServicosLogsPanelProps> = ({
  logs,
  isRunning,
}) => {
  if (!isRunning && logs.length === 0) return null;

  return (
    <div
      className="sgp-card animate-fade"
      style={{
        padding: "12px",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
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
          Progresso do Lançamento
        </span>
        {isRunning && (
          <span
            className="pulse-dot"
            style={{
              display: "inline-block",
              width: "8px",
              height: "8px",
              borderRadius: "50%",
              backgroundColor: "#a6e3a1",
            }}
          ></span>
        )}
      </div>

      <div
        style={{
          backgroundColor: "#0d1117",
          borderRadius: "6px",
          padding: "8px",
          fontFamily: "Consolas, monospace",
          fontSize: "0.62rem",
          color: "#c9d1d9",
          maxHeight: "120px",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: "4px",
          border: "1px solid rgba(255,255,255,0.05)",
        }}
      >
        {logs.map((log, idx) => {
          const isSuccess = log.includes("✓");
          const isError = log.includes("Erro") || log.includes("❌");
          const color = isSuccess
            ? "#a6e3a1"
            : isError
              ? "#f38ba8"
              : "#c9d1d9";
          return (
            <div key={idx} style={{ color }}>
              {log}
            </div>
          );
        })}
        {logs.length === 0 && (
          <span style={{ color: "rgba(255,255,255,0.3)" }}>
            Aguardando início...
          </span>
        )}
      </div>
    </div>
  );
};
