import { memo, useState } from "react";
import { Icon } from "../../lib/Icon";
import { sgp } from "../../lib/sgp";
import { storage } from "../../lib/storage";
import { toast } from "../../lib/toast";

interface ContractSearchProps {
  onSearchSuccess?: (contractId: string) => void;
}

export const ContractSearch = memo<ContractSearchProps>(
  ({ onSearchSuccess }) => {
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
      <div className="sgp-flex-col-gap-6">
        <label
          htmlFor="sgp-contract-search"
          className="sgp-text-xs sgp-text-bold sgp-text-accent sgp-opacity-80"
        >
          BUSCA RÁPIDA POR CONTRATO (.35)
        </label>
        <div className="sgp-flex-row-gap-6">
          <input
            id="sgp-contract-search"
            type="text"
            placeholder="Nº do Contrato..."
            value={searchContract}
            onChange={(e) => setSearchContract(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                handleSearchContract();
              }
            }}
            className="sgp-flex-1"
            style={{
              background: "rgba(0,0,0,0.2)",
              border: "1px solid var(--sgp-border-accent)",
              borderRadius: "6px",
              padding: "8px 10px",
              color: "#fff",
              fontSize: "0.85rem",
              outline: "none",
            }}
          />
          <button
            type="button"
            onClick={handleSearchContract}
            className="sgp-cursor-pointer"
            style={{
              background: "var(--sgp-accent)",
              color: "#07070d",
              borderRadius: "6px",
              padding: "8px 12px",
              border: "none",
              fontSize: "0",
              lineHeight: "0",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="🔍" size={14} />
          </button>
        </div>
      </div>
    );
  }
);
