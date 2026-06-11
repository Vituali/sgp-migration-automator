import React from "react";

import type { MigrationData } from "../../../types/migration";

interface CollectedClientCardProps {
  collectedData: MigrationData | null;
}

export const CollectedClientCard: React.FC<CollectedClientCardProps> = ({
  collectedData,
}) => {
  if (
    !collectedData ||
    (!collectedData.nomeCliente &&
      !collectedData.searchContractId &&
      !collectedData.contratoIdOrigem &&
      !collectedData.contratoInfoOrigem?.id)
  ) {
    return null;
  }

  return (
    <div
      style={{
        marginTop: "0px",
        marginBottom: "16px",
        padding: "12px",
        background: "rgba(166, 227, 161, 0.1)",
        borderRadius: "8px",
        border: "1px solid rgba(166, 227, 161, 0.3)",
      }}
    >
      <h4
        style={{
          margin: "0 0 10px 0",
          fontSize: "0.85rem",
          color: "#a6e3a1",
          display: "flex",
          alignItems: "center",
          gap: "6px",
        }}
      >
        👤 Cliente Coletado (.35)
      </h4>
      <div
        style={{
          fontSize: "0.8rem",
          color: "var(--sgp-text-muted)",
          lineHeight: "1.4",
        }}
      >
        <div style={{ marginBottom: "4px" }}>
          <b style={{ color: "#fff" }}>Nome:</b>{" "}
          {collectedData.nomeCliente || "---"}
        </div>
        <div>
          <b style={{ color: "#fff" }}>Contrato Origem:</b>{" "}
          <span style={{ color: "#a6e3a1" }}>
            {collectedData.searchContractId ||
              collectedData.contratoIdOrigem ||
              collectedData.contratoInfoOrigem?.id ||
              "---"}
          </span>
        </div>
      </div>
    </div>
  );
};
