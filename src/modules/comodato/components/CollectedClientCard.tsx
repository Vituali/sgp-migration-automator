import type React from "react";
import { Icon } from "../../../lib/Icon";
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
    <div className="sgp-collected-client-card">
      <h4>
        <Icon name="👤" size={14} /> Cliente Coletado (.35)
      </h4>
      <div className="sgp-collected-client-body">
        <div className="sgp-mb-4">
          <b style={{ color: "#fff" }}>Nome:</b>{" "}
          {collectedData.nomeCliente || "---"}
        </div>
        <div>
          <b style={{ color: "#fff" }}>Contrato Origem:</b>{" "}
          <span className="sgp-text-success">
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
