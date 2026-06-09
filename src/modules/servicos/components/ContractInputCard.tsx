import React from 'react';

interface ContractInputCardProps {
  contractId: string;
  setContractId: (val: string) => void;
  isRunning: boolean;
}

export const ContractInputCard: React.FC<ContractInputCardProps> = ({
  contractId,
  setContractId,
  isRunning,
}) => {
  return (
    <div
      className="sgp-card animate-fade"
      style={{
        padding: "12px",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
        <label
          style={{
            fontSize: "0.68rem",
            fontWeight: "bold",
            color: "rgba(255,255,255,0.7)",
            textTransform: "uppercase",
          }}
        >
          ID do Contrato
        </label>
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          disabled={isRunning}
          value={contractId}
          onChange={(e) => setContractId(e.target.value.replace(/\D/g, ""))}
          placeholder="Ex: 138848"
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: "8px 10px",
            fontSize: "0.75rem",
            backgroundColor: "rgba(0,0,0,0.2)",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: "6px",
            color: "#fff",
            outline: "none",
            transition: "border-color 0.2s",
          }}
        />
        {window.location.pathname.match(/\/(?:clientecontrato|contrato)\/(\d+)\//) && (
          <span
            style={{
              fontSize: "0.6rem",
              color: "var(--sgp-accent, #62b6cb)",
              opacity: 0.8,
            }}
          >
            ✓ Detectado automaticamente a partir da página ativa.
          </span>
        )}
      </div>
    </div>
  );
};
