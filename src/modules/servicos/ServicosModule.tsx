import React, { useState } from "react";
import { storage } from "../../lib/storage";
import { useServicos } from "./hooks/useServicos";
import {
  findInternetServiceId,
  findAllContractIds,
} from "./utils/servicosDomHelpers";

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
  { id: "MINIBOOK_ATI", label: "Minibook", price: "R$ 12,90" },
  { id: "COMICBOOK_ATI", label: "Comicbook", price: "R$ 10,90" },
  { id: "NEWS_ATI", label: "News", price: "R$ 8,90" },
];

export const ServicosModule: React.FC<ServicosModuleProps> = ({
  setWorkMode,
}) => {
  const { data, startAutomation, pauseAutomation, resetAutomation } =
    useServicos();
  const [detectedContractIds] = useState<string[]>(() => findAllContractIds());
  const [selectedContractId, setSelectedContractId] = useState(() => {
    const ids = findAllContractIds();
    return ids.length > 0 ? ids[0] : "";
  });
  const [isManualInput, setIsManualInput] = useState(() => {
    const ids = findAllContractIds();
    return ids.length === 0;
  });
  const [manualContractId, setManualContractId] = useState("");
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [changePlan, setChangePlan] = useState(false);
  const [contractTemplate, setContractTemplate] = useState("");
  const [internetPlan, setInternetPlan] = useState("");

  // Derived state to avoid calling setState in useEffect
  // Derived state to avoid calling setState in useEffect
  const contractId =
    data.contractId ||
    (isManualInput ? manualContractId : selectedContractId) ||
    (() => {
      const path = window.location.pathname;
      const match = path.match(/\/(?:clientecontrato|contrato)\/(\d+)\//);
      if (match && match[1]) return match[1];

      // Fallback: se estiver na página de serviço de internet, tenta pegar o ID do contrato
      const contractLink = document.querySelector(
        'a[href*="/admin/contrato/"]'
      ) as HTMLAnchorElement;
      const matchC = contractLink?.href.match(/\/contrato\/(\d+)\//);
      if (matchC && matchC[1]) return matchC[1];

      return "";
    })();

  const internetServiceId =
    data.internetServiceId ||
    (() => {
      const path = window.location.pathname;
      const match = path.match(/\/servicos\/internet\/(\d+)\//);
      if (match && match[1]) return match[1];
      if (contractId) {
        return findInternetServiceId(contractId);
      }
      return "";
    })();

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
        "EBOOK_PREMIUM_ATI",
        "AUDIOBOOK_PREMIUM_ATI",
        "NEWS_ATI",
      ]);
      setChangePlan(true);
      setContractTemplate("CONTRATO RESIDENCIAL 600MEGA");
      setInternetPlan(
        "NOVO - COMBO RESIDENCIAL 600MEGA FIDELIDADE + LIVRARIA DIGITAL"
      );
    } else if (presetType === "combo_920") {
      setSelectedServices([
        "EBOOK_PREMIUM_ATI",
        "AUDIOBOOK_PREMIUM_ATI",
        "MINIBOOK_ATI",
        "COMICBOOK_ATI",
        "NEWS_ATI",
      ]);
      setChangePlan(true);
      setContractTemplate("CONTRATO RESIDENCIAL 920MEGA");
      setInternetPlan("NOVO - COMBO RESIDENCIAL 920MEGA");
    } else {
      setSelectedServices([]);
      setChangePlan(false);
      setContractTemplate("");
      setInternetPlan("");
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

      {/* PAINEL DE CONTROLE DE ENTRADA DO CONTRATO */}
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
          {!isManualInput && detectedContractIds.length > 0 ? (
            <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
              <select
                disabled={isRunning}
                value={selectedContractId}
                onChange={(e) => {
                  if (e.target.value === "manual") {
                    setIsManualInput(true);
                  } else {
                    setSelectedContractId(e.target.value);
                  }
                }}
                style={{
                  flex: 1,
                  padding: "8px 10px",
                  fontSize: "0.75rem",
                  backgroundColor: "rgba(0,0,0,0.2)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: "6px",
                  color: "#fff",
                  outline: "none",
                }}
              >
                {detectedContractIds.map((id) => (
                  <option key={id} value={id}>
                    Contrato: {id}
                  </option>
                ))}
                <option value="manual">Digitar ID manualmente...</option>
              </select>
              <span
                style={{
                  fontSize: "0.8rem",
                  color: "#a6e3a1",
                  fontWeight: "bold",
                }}
                title="Contrato detectado automaticamente"
              >
                ✓
              </span>
            </div>
          ) : (
            <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                disabled={isRunning}
                value={contractId}
                onChange={(e) =>
                  setManualContractId(e.target.value.replace(/\D/g, ""))
                }
                placeholder="Ex: 138848"
                style={{
                  flex: 1,
                  boxSizing: "border-box",
                  padding: "8px 10px",
                  fontSize: "0.75rem",
                  backgroundColor: "rgba(0,0,0,0.2)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: "6px",
                  color: "#fff",
                  outline: "none",
                }}
              />
              {detectedContractIds.length > 0 && (
                <button
                  className="sgp-btn sgp-btn-secondary"
                  style={{
                    padding: "6px 10px",
                    fontSize: "0.62rem",
                    width: "auto",
                    background: "rgba(255,255,255,0.05)",
                  }}
                  onClick={() => setIsManualInput(false)}
                >
                  Voltar
                </button>
              )}
            </div>
          )}
          {detectedContractIds.length > 0 && !isManualInput && (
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

      {/* SELEÇÃO DOS SERVIÇOS */}
      {!isRunning && (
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
      )}

      {/* SEÇÃO DE ALTERAÇÃO DE PLANO */}
      {!isRunning && (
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
              ⚙️ Alteração de Plano
            </span>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={changePlan}
                onChange={(e) => setChangePlan(e.target.checked)}
                style={{ cursor: "pointer" }}
              />
              <span
                style={{
                  fontSize: "0.68rem",
                  color: "#fff",
                  fontWeight: "bold",
                }}
              >
                Ativar
              </span>
            </label>
          </div>

          {changePlan && (
            <div
              className="animate-fade"
              style={{ display: "flex", flexDirection: "column", gap: "8px" }}
            >
              {/* Modelo de Contrato */}
              <div
                style={{ display: "flex", flexDirection: "column", gap: "4px" }}
              >
                <label
                  style={{
                    fontSize: "0.62rem",
                    color: "rgba(255,255,255,0.5)",
                  }}
                >
                  MODELO DE CONTRATO (SELECT2)
                </label>
                <input
                  type="text"
                  list="contract-templates-list"
                  value={contractTemplate}
                  onChange={(e) => setContractTemplate(e.target.value)}
                  placeholder="Ex: CONTRATO RESIDENCIAL 600MEGA"
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    padding: "6px 8px",
                    fontSize: "0.75rem",
                    backgroundColor: "rgba(0,0,0,0.2)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: "6px",
                    color: "#fff",
                    outline: "none",
                  }}
                />
                <datalist id="contract-templates-list">
                  <option value="CONTRATO RESIDENCIAL 600MEGA" />
                  <option value="CONTRATO RESIDENCIAL 920MEGA" />
                  <option value="Contrato PJ 600 MEGA 10 Dispositivos" />
                  <option value="Contrato PJ 300 MEGA 10 Dispositivos" />
                  <option value="CONTRATO MEI 300 MEGA (5 DISPOSITIVOS)" />
                  <option value="CONTRATO EMPRESARIAL 400MEGA IP FIXO" />
                  <option value="CONTRATO EMPRESARIAL 300MEGA IP FIXO" />
                  <option value="NOVO - MIGRAÇÃO" />
                  <option value="NOVO - SKEELO" />
                </datalist>
              </div>

              {/* Plano de Internet */}
              <div
                style={{ display: "flex", flexDirection: "column", gap: "4px" }}
              >
                <label
                  style={{
                    fontSize: "0.62rem",
                    color: "rgba(255,255,255,0.5)",
                  }}
                >
                  PLANO DE INTERNET (SELECT2)
                </label>
                <input
                  type="text"
                  list="internet-plans-list"
                  value={internetPlan}
                  onChange={(e) => setInternetPlan(e.target.value)}
                  placeholder="Ex: NOVO - COMBO RESIDENCIAL 600MEGA..."
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    padding: "6px 8px",
                    fontSize: "0.75rem",
                    backgroundColor: "rgba(0,0,0,0.2)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: "6px",
                    color: "#fff",
                    outline: "none",
                  }}
                />
                <datalist id="internet-plans-list">
                  <option value="NOVO - COMBO RESIDENCIAL 600MEGA FIDELIDADE + LIVRARIA DIGITAL" />
                  <option value="NOVO - COMBO RESIDENCIAL 920MEGA" />
                  <option value="RESIDENCIAL ATI - FIBRA 300MEGA" />
                </datalist>
              </div>
            </div>
          )}
        </div>
      )}

      {/* LOG DE EXECUÇÃO EM TEMPO REAL */}
      {(isRunning || data.logs.length > 0) && (
        <div
          className="sgp-card"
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
            {data.logs.map((log, idx) => {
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
            {data.logs.length === 0 && (
              <span style={{ color: "rgba(255,255,255,0.3)" }}>
                Aguardando início...
              </span>
            )}
          </div>
        </div>
      )}

      {/* AÇÕES DE EXECUÇÃO */}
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
            onClick={() =>
              startAutomation(
                contractId,
                selectedServices,
                changePlan,
                contractTemplate,
                internetPlan,
                internetServiceId
              )
            }
          >
            🚀 Lançar Serviços em Lote
          </button>
        )}

        {!isRunning && data.logs.length > 0 && (
          <button
            className="sgp-btn sgp-btn-secondary"
            style={{ padding: "6px", fontSize: "0.65rem" }}
            onClick={resetAutomation}
          >
            Limpar Histórico / Reset
          </button>
        )}
      </div>
    </div>
  );
};
