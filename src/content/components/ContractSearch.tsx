import React, { useState } from "react";
import { storage } from "../../lib/storage";
import { sgp } from "../../lib/sgp";
import { toast } from "../../lib/toast";

interface ContractSearchProps {
  onSearchSuccess?: (contractId: string) => void;
}

export const ContractSearch: React.FC<ContractSearchProps> = ({
  onSearchSuccess,
}) => {
  const [searchContract, setSearchContract] = useState("");

  const handleSearchContract = async () => {
    const cleanNum = searchContract.trim();
    if (!cleanNum) {
      toast.error("Digite o número do contrato.");
      return;
    }

    toast.info(`Buscando contrato ${cleanNum}...`);
    try {
      // Limpa os dados do cliente anterior ao iniciar uma nova busca rápida por contrato
      const updated = {
        loginOriginal: "",
        loginAlterado: "",
        serial: "",
        oltNome: "",
        oltId: "",
        ponLabel: "",
        ponId: "",
        templateNome: "",
        ident: "",
        servicoIdOrigem: "",
        onuIdOrigem: "",
        onuLogin: "",
        onuPassword: "",
        wifiSsid: "",
        wifiPassword: "",
        wifiChannel: "",
        wifiSsid5: "",
        wifiPassword5: "",
        wifiChannel5: "",
        status: "idle" as const,
        completedSteps: [],
        timestamp: Date.now(),
        servicoIdDestino: "",
        session_disconnected: false,
        contratoIdOrigem: "",
        contratoIdDestino: "",
        nomeCliente: "",
        ip: "",
        searchContractId: cleanNum,
      };
      await storage.setMigrationData(updated);

      sgp.autoSearchContract(cleanNum);
      if (onSearchSuccess) {
        onSearchSuccess(cleanNum);
      }
    } catch (err) {
      console.error("[ContractSearch] Erro ao buscar contrato:", err);
      toast.error("Erro ao iniciar busca do contrato.");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label
        style={{
          fontSize: "0.7rem",
          fontWeight: "bold",
          color: "var(--sgp-accent)",
          opacity: 0.8,
        }}
      >
        BUSCA RÁPIDA POR CONTRATO (.35)
      </label>
      <div style={{ display: "flex", gap: 6 }}>
        <input
          type="text"
          placeholder="Nº do Contrato..."
          value={searchContract}
          onChange={(e) => setSearchContract(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              handleSearchContract();
            }
          }}
          style={{
            flex: 1,
            background: "rgba(0,0,0,0.2)",
            border: "1px solid rgba(137, 180, 250, 0.3)",
            borderRadius: "6px",
            padding: "8px 10px",
            color: "#fff",
            fontSize: "0.85rem",
            outline: "none",
          }}
        />
        <button
          onClick={handleSearchContract}
          style={{
            background: "var(--sgp-accent)",
            color: "#11111b",
            border: "none",
            borderRadius: "6px",
            padding: "0 12px",
            fontWeight: "bold",
            cursor: "pointer",
            fontSize: "0.8rem",
          }}
        >
          🔍
        </button>
      </div>
    </div>
  );
};
