import type React from "react";
import { useState } from "react";
import { Icon } from "../../lib/Icon";
import { storage } from "../../lib/storage";
import { useServicos } from "./hooks/useServicos";
import {
  findAllContractIds,
  findInternetServiceId,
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
      if (match?.[1]) return match[1];

      // Fallback: se estiver na página de serviço de internet, tenta pegar o ID do contrato
      const contractLink = document.querySelector(
        'a[href*="/admin/contrato/"]'
      ) as HTMLAnchorElement;
      const matchC = contractLink?.href.match(/\/contrato\/(\d+)\//);
      if (matchC?.[1]) return matchC[1];

      return "";
    })();

  const internetServiceId =
    data.internetServiceId ||
    (() => {
      const path = window.location.pathname;
      const match = path.match(/\/servicos\/internet\/(\d+)\//);
      if (match?.[1]) return match[1];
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
    <div className="sgp-comodato sgp-flex-col-gap-12 animate-fade">
      {/* Cabeçalho do Módulo */}
      <div className="sgp-module-header">
        <span className="sgp-module-title-lg">
          <Icon name="🌐" size={14} /> Serviços Digitais
        </span>
        {!isRunning && (
          <button
            className="sgp-btn sgp-btn-secondary sgp-module-btn-mudar"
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
      <div className="sgp-card sgp-module-card animate-fade">
        <div className="sgp-module-form-field">
          <label className="sgp-module-label-uppercase">ID do Contrato</label>
          {!isManualInput && detectedContractIds.length > 0 ? (
            <div className="sgp-flex-row-gap-6">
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
                className="sgp-module-input"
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
                  color: "var(--sgp-success)",
                  fontWeight: "bold",
                }}
                title="Contrato detectado automaticamente"
              >
                <Icon name="✓" size={14} />
              </span>
            </div>
          ) : (
            <div className="sgp-flex-row-gap-6">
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
                className="sgp-module-input"
              />
              {detectedContractIds.length > 0 && (
                <button
                  className="sgp-btn sgp-btn-secondary sgp-module-btn-mudar"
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
                color: "var(--sgp-accent)",
                opacity: 0.8,
              }}
            >
              <Icon name="✓" size={14} /> Detectado automaticamente a partir da
              página ativa.
            </span>
          )}
        </div>
      </div>

      {/* SELEÇÃO DOS SERVIÇOS */}
      {!isRunning && (
        <div className="sgp-card sgp-module-card">
          <div className="sgp-module-section-header">
            <span className="sgp-module-section-title">
              Serviços Digitais a Lançar
            </span>
            <span className="sgp-module-section-subtitle">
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
              <Icon name="🚀" size={14} /> Combo 600 (3)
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
              <Icon name="👑" size={14} /> Combo 920 (5)
            </button>
            <button
              className="sgp-btn"
              style={{
                flex: 0.8,
                padding: "4px",
                fontSize: "0.6rem",
                background: "var(--sgp-error-bg)",
                color: "var(--sgp-error)",
                border: "1px solid var(--sgp-error-bg)",
              }}
              onClick={() => applyPreset("none")}
            >
              Limpar
            </button>
          </div>

          {/* Grade de opções de Serviços */}
          <div className="sgp-module-service-grid">
            {AVAILABLE_SERVICES.map((service) => {
              const checked = selectedServices.includes(service.id);
              return (
                <div
                  key={service.id}
                  onClick={() => handleToggleService(service.id)}
                  className={`sgp-module-service-option ${checked ? "checked" : "unchecked"}`}
                >
                  <div className="sgp-module-service-label">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {}}
                      className="sgp-cursor-pointer"
                    />
                    <span
                      className={`sgp-module-service-text ${checked ? "checked" : "unchecked"}`}
                    >
                      {service.label}
                    </span>
                  </div>
                  <span
                    className={`sgp-module-service-price ${checked ? "checked" : "unchecked"}`}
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
        <div className="sgp-card sgp-module-card">
          <div className="sgp-module-section-header">
            <span className="sgp-module-section-title">
              <Icon name="⚙️" size={14} /> Alteração de Plano
            </span>
            <label className="sgp-flex-row-gap-6 sgp-cursor-pointer">
              <input
                type="checkbox"
                checked={changePlan}
                onChange={(e) => setChangePlan(e.target.checked)}
                className="sgp-cursor-pointer"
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
            <div className="sgp-flex-col-gap-8 animate-fade">
              {/* Modelo de Contrato */}
              <div className="sgp-module-form-field">
                <label className="sgp-module-label">
                  MODELO DE CONTRATO (SELECT2)
                </label>
                <input
                  type="text"
                  list="contract-templates-list"
                  value={contractTemplate}
                  onChange={(e) => setContractTemplate(e.target.value)}
                  placeholder="Ex: CONTRATO RESIDENCIAL 600MEGA"
                  className="sgp-module-input sgp-w-full"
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
              <div className="sgp-module-form-field">
                <label className="sgp-module-label">
                  PLANO DE INTERNET (SELECT2)
                </label>
                <input
                  type="text"
                  list="internet-plans-list"
                  value={internetPlan}
                  onChange={(e) => setInternetPlan(e.target.value)}
                  placeholder="Ex: NOVO - COMBO RESIDENCIAL 600MEGA..."
                  className="sgp-module-input sgp-w-full"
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
        <div className="sgp-card sgp-module-card">
          <div className="sgp-module-section-header">
            <span className="sgp-module-section-title">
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
                  backgroundColor: "var(--sgp-success)",
                }}
              ></span>
            )}
          </div>

          <div className="sgp-module-log-container">
            {data.logs.map((log, idx) => {
              const isSuccess = log.includes("✓");
              const isError = log.includes("Erro") || log.includes("❌");
              const color = isSuccess
                ? "var(--sgp-success)"
                : isError
                  ? "var(--sgp-error)"
                  : "var(--sgp-text)";
              return (
                <div key={idx} style={{ color }}>
                  {log}
                </div>
              );
            })}
            {data.logs.length === 0 && (
              <span className="sgp-module-log-placeholder">
                Aguardando início...
              </span>
            )}
          </div>
        </div>
      )}

      {/* AÇÕES DE EXECUÇÃO */}
      <div className="sgp-flex-col-gap-8">
        {isRunning ? (
          <button
            className="sgp-btn sgp-module-action-btn sgp-module-action-btn-error"
            onClick={pauseAutomation}
          >
            ⏸ Pausar Automação
          </button>
        ) : (
          <button
            className="sgp-btn pulsing-btn-accent sgp-module-action-btn sgp-module-action-btn-accent"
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
            <Icon name="🚀" size={16} /> Lançar Serviços em Lote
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
