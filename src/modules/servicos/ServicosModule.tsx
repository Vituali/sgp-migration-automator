import React, { useState, useEffect } from "react";
import { storage } from "../../lib/storage";
import { useServicos } from "./hooks/useServicos";
import { ContractInputCard } from "./components/ContractInputCard";
import { ServicesSelectorCard } from "./components/ServicesSelectorCard";
import { ServicosLogsPanel } from "./components/ServicosLogsPanel";
import { ServicosActionButtons } from "./components/ServicosActionButtons";

interface ServicosModuleProps {
  setWorkMode: (mode: "menu" | "migration" | "comodato" | "servicos") => void;
}

const AVAILABLE_SERVICES = [
  { id: "EBOOK_PREMIUM_ATI", label: "Ebook Premium", price: "R$ 24,90" },
  {
    id: "AUDIOBOOK_PREMIUM_ATI",
    label: "Audiobook Premium",
    price: "R$ 24,90",
  },
  { id: "NEWS_ATI", label: "News", price: "R$ 8,90" },
  { id: "MINIBOOK_ATI", label: "Minibook", price: "R$ 12,90" },
  { id: "COMICBOOK_ATI", label: "Comicbook", price: "R$ 10,90" },
];

export const ServicosModule: React.FC<ServicosModuleProps> = ({
  setWorkMode,
}) => {
  const { data, startAutomation, pauseAutomation, resetAutomation } =
    useServicos();
  const [contractId, setContractId] = useState("");
  const [selectedServices, setSelectedServices] = useState<string[]>([]);

  // Tenta auto-detectar o contrato ID da URL do SGP
  useEffect(() => {
    const path = window.location.pathname;
    const match = path.match(/\/(?:clientecontrato|contrato)\/(\d+)\//);
    if (match && match[1]) {
      setContractId(match[1]);
    } else if (data.contractId) {
      setContractId(data.contractId);
    }
  }, [data.contractId]);

  const handleToggleService = (id: string) => {
    if (selectedServices.includes(id)) {
      setSelectedServices((prev) => prev.filter((s) => s !== id));
    } else {
      setSelectedServices((prev) => [...prev, id]);
    }
  };

  const applyPreset = (presetType: "combo_600" | "combo_920" | "none") => {
    if (presetType === "combo_600") {
      setSelectedServices([
        "AUDIOBOOK_PREMIUM_ATI",
        "EBOOK_PREMIUM_ATI",
        "NEWS_ATI",
      ]);
    } else if (presetType === "combo_920") {
      setSelectedServices([
        "AUDIOBOOK_PREMIUM_ATI",
        "COMICBOOK_ATI",
        "EBOOK_PREMIUM_ATI",
        "MINIBOOK_ATI",
        "NEWS_ATI",
      ]);
    } else {
      setSelectedServices([]);
    }
  };

  const isRunning = data.status === "running";

  return (
    <div
      className="sgp-comodato animate-fade"
      style={{ display: "flex", flexDirection: "column", gap: "12px" }}
    >
      {/* Cabeçalho do Módulo */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "4px 12px 12px 12px",
          borderBottom: "1px solid rgba(255,255,255,0.05)",
        }}
      >
        <span
          style={{
            fontSize: "0.72rem",
            fontWeight: "bold",
            color: "var(--sgp-accent, #62b6cb)",
            opacity: 0.9,
            textTransform: "uppercase",
            letterSpacing: "1px",
            display: "flex",
            alignItems: "center",
            gap: "6px",
          }}
        >
          🌐 Serviços Digitais
        </span>
        {!isRunning && (
          <button
            className="sgp-btn sgp-btn-secondary"
            style={{
              padding: "3px 8px",
              fontSize: "0.62rem",
              width: "auto",
              background: "rgba(255,255,255,0.05)",
              opacity: 0.8,
            }}
            onClick={async () => {
              setWorkMode("menu");
              await storage.setUiSettings({ currentMode: "menu" });
            }}
          >
            Mudar Módulo
          </button>
        )}
      </div>

      <ContractInputCard
        contractId={contractId}
        setContractId={setContractId}
        isRunning={isRunning}
      />

      <ServicesSelectorCard
        selectedServices={selectedServices}
        AVAILABLE_SERVICES={AVAILABLE_SERVICES}
        applyPreset={applyPreset}
        handleToggleService={handleToggleService}
        isRunning={isRunning}
      />

      <ServicosLogsPanel
        logs={data.logs}
        isRunning={isRunning}
      />

      <ServicosActionButtons
        isRunning={isRunning}
        pauseAutomation={pauseAutomation}
        startAutomation={startAutomation}
        resetAutomation={resetAutomation}
        contractId={contractId}
        selectedServices={selectedServices}
        logsLength={data.logs.length}
      />
    </div>
  );
};

export default ServicosModule;
