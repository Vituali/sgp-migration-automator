import type React from "react";
import { useEffect, useState } from "react";
import { Icon } from "../../lib/Icon";
import { storage } from "../../lib/storage";
import { AVAILABLE_SERVICES, CONTRACT_TEMPLATES, INTERNET_PLANS, SERVICE_PRESETS, SERVICE_PRESETS_MAP } from "./constants/servicosConfig";
import { useServicos } from "./hooks/useServicos";
import { findAllContractIds, findInternetServiceId } from "./utils/servicosDomHelpers";

interface ServicosModuleProps {
  setWorkMode: (mode: "menu" | "migration" | "comodato" | "servicos") => void;
}

export const ServicosModule: React.FC<ServicosModuleProps> = ({ setWorkMode }) => {
  const { data, startAutomation, pauseAutomation, resetAutomation } = useServicos();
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
  const [selectedPresetId, setSelectedPresetId] = useState("");

  // Carrega a configuração prévia salva (mantém o combo/planos selecionados entre clientes)
  useEffect(() => {
    let isMounted = true;
    const loadSaved = async () => {
      const saved = await storage.getServicosSavedConfig();
      if (!isMounted || !saved) return;
      if (saved.selectedServices && saved.selectedServices.length > 0) {
        setSelectedServices(saved.selectedServices);
      }
      if (saved.changePlan !== undefined) {
        setChangePlan(saved.changePlan);
      }
      if (saved.contractTemplate) {
        setContractTemplate(saved.contractTemplate);
      }
      if (saved.internetPlan) {
        setInternetPlan(saved.internetPlan);
      }
      if (saved.selectedPresetId) {
        setSelectedPresetId(saved.selectedPresetId);
      }
    };
    loadSaved();
    return () => {
      isMounted = false;
    };
  }, []);

  // Derived state to avoid calling setState in useEffect
  const contractId =
    data.contractId ||
    (isManualInput ? manualContractId : selectedContractId) ||
    (() => {
      const path = window.location.pathname;
      const match = path.match(/\/(?:clientecontrato|contrato)\/(\d+)\//);
      if (match?.[1]) return match[1];

      // Fallback: se estiver na página de serviço de internet, tenta pegar o ID do contrato
      const contractLink = document.querySelector('a[href*="/admin/contrato/"]') as HTMLAnchorElement;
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

  const handleSelectPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    if (!presetId) {
      clearPreset();
      return;
    }
    const preset = SERVICE_PRESETS_MAP[presetId];
    if (preset) {
      setSelectedServices(preset.services);
      setChangePlan(true);
      setContractTemplate(preset.contractTemplate);
      setInternetPlan(preset.internetPlan);
      storage.setServicosSavedConfig({
        selectedPresetId: presetId,
        selectedServices: preset.services,
        changePlan: true,
        contractTemplate: preset.contractTemplate,
        internetPlan: preset.internetPlan,
      });
    }
  };

  const handleToggleService = (id: string) => {
    const nextServices = selectedServices.includes(id) ? selectedServices.filter((s) => s !== id) : [...selectedServices, id];
    setSelectedServices(nextServices);

    const matchedPreset = Object.values(SERVICE_PRESETS_MAP).find((p) => p.services.length === nextServices.length && p.services.every((s) => nextServices.includes(s)));
    const newPresetId = matchedPreset ? matchedPreset.id : "custom";
    setSelectedPresetId(newPresetId);
    storage.setServicosSavedConfig({
      selectedPresetId: newPresetId,
      selectedServices: nextServices,
    });
  };

  const clearPreset = () => {
    setSelectedPresetId("");
    setSelectedServices([]);
    setChangePlan(false);
    setContractTemplate("");
    setInternetPlan("");
    storage.setServicosSavedConfig({
      selectedPresetId: "",
      selectedServices: [],
      changePlan: false,
      contractTemplate: "",
      internetPlan: "",
    });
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
            type="button"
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
              <span className="sgp-module-detected-badge" title="Contrato detectado automaticamente">
                <Icon name="✓" size={14} />
              </span>
            </div>
          ) : (
            <div className="sgp-flex-row-gap-6">
              <input type="text" inputMode="numeric" pattern="[0-9]*" disabled={isRunning} value={contractId} onChange={(e) => setManualContractId(e.target.value.replace(/\D/g, ""))} placeholder="Ex: 138848" className="sgp-module-input" />
              {detectedContractIds.length > 0 && (
                <button type="button" className="sgp-btn sgp-btn-secondary sgp-module-btn-mudar" onClick={() => setIsManualInput(false)}>
                  Voltar
                </button>
              )}
            </div>
          )}
          {detectedContractIds.length > 0 && !isManualInput && (
            <span className="sgp-module-detected-hint">
              <Icon name="✓" size={14} /> Detectado automaticamente a partir da página ativa.
            </span>
          )}
        </div>
      </div>

      {/* SELEÇÃO DOS SERVIÇOS */}
      {!isRunning && (
        <div className="sgp-card sgp-module-card">
          <div className="sgp-module-section-header">
            <span className="sgp-module-section-title">Serviços Digitais a Lançar</span>
            <div className="sgp-flex-row-gap-6">
              <span className="sgp-module-section-subtitle">{selectedServices.length} selecionado(s)</span>
              {(selectedServices.length > 0 || changePlan) && (
                <button type="button" className="sgp-btn sgp-btn-preset-clear-mini" onClick={clearPreset} title="Limpar seleção atual">
                  Limpar
                </button>
              )}
            </div>
          </div>

          {/* Seletor Dropdown de Presets / Combos */}
          <div className="sgp-module-form-field">
            <select value={selectedPresetId} onChange={(e) => handleSelectPreset(e.target.value)} className="sgp-module-input sgp-preset-select">
              <option value="">⚡ Selecionar Preset / Combo...</option>
              <optgroup label="🏠 RESIDENCIAL">
                {SERVICE_PRESETS.filter((p) => p.category === "residencial").map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.icon} {preset.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="🏢 COMERCIAL / MEI">
                {SERVICE_PRESETS.filter((p) => p.category === "comercial").map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.icon} {preset.label}
                  </option>
                ))}
              </optgroup>
              {selectedPresetId === "custom" && <option value="custom">✏️ Seleção Personalizada</option>}
            </select>
          </div>

          {/* Grade de opções de Serviços */}
          <div className="sgp-module-service-grid">
            {AVAILABLE_SERVICES.map((service) => {
              const checked = selectedServices.includes(service.id);
              return (
                <div key={service.id} onClick={() => handleToggleService(service.id)} className={`sgp-module-service-option ${checked ? "checked" : "unchecked"}`}>
                  <div className="sgp-module-service-label">
                    <input type="checkbox" checked={checked} onChange={() => {}} className="sgp-cursor-pointer" />
                    <span className={`sgp-module-service-text ${checked ? "checked" : "unchecked"}`}>{service.label}</span>
                  </div>
                  <span className={`sgp-module-service-price ${checked ? "checked" : "unchecked"}`}>{service.price}</span>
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
                onChange={(e) => {
                  setChangePlan(e.target.checked);
                  storage.setServicosSavedConfig({
                    changePlan: e.target.checked,
                  });
                }}
                className="sgp-cursor-pointer"
              />
              <span className="sgp-module-toggle-label">Ativar</span>
            </label>
          </div>

          {changePlan && (
            <div className="sgp-flex-col-gap-8 animate-fade">
              {/* Modelo de Contrato */}
              <div className="sgp-module-form-field">
                <label className="sgp-module-label">MODELO DE CONTRATO (SELECT2)</label>
                <input
                  type="text"
                  list="contract-templates-list"
                  value={contractTemplate}
                  onChange={(e) => {
                    setContractTemplate(e.target.value);
                    storage.setServicosSavedConfig({
                      contractTemplate: e.target.value,
                    });
                  }}
                  placeholder="Ex: CONTRATO RESIDENCIAL 600MEGA"
                  className="sgp-module-input sgp-w-full"
                />
                <datalist id="contract-templates-list">
                  {CONTRACT_TEMPLATES.map((template) => (
                    <option key={template} value={template} />
                  ))}
                </datalist>
              </div>

              {/* Plano de Internet */}
              <div className="sgp-module-form-field">
                <label className="sgp-module-label">PLANO DE INTERNET (SELECT2)</label>
                <input
                  type="text"
                  list="internet-plans-list"
                  value={internetPlan}
                  onChange={(e) => {
                    setInternetPlan(e.target.value);
                    storage.setServicosSavedConfig({
                      internetPlan: e.target.value,
                    });
                  }}
                  placeholder="Ex: NOVO - COMBO RESIDENCIAL 600MEGA..."
                  className="sgp-module-input sgp-w-full"
                />
                <datalist id="internet-plans-list">
                  {INTERNET_PLANS.map((plan) => (
                    <option key={plan} value={plan} />
                  ))}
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
            <span className="sgp-module-section-title">Progresso do Lançamento</span>
            {isRunning && <span className="pulse-dot sgp-pulse-dot-success"></span>}
          </div>

          <div className="sgp-module-log-container">
            {data.logs.map((log, idx) => {
              const isSuccess = log.includes("✓");
              const isError = log.includes("Erro") || log.includes("❌");
              const color = isSuccess ? "var(--sgp-success)" : isError ? "var(--sgp-error)" : "var(--sgp-text)";
              return (
                <div key={idx} style={{ color }}>
                  {log}
                </div>
              );
            })}
            {data.logs.length === 0 && <span className="sgp-module-log-placeholder">Aguardando início...</span>}
          </div>
        </div>
      )}

      {/* AÇÕES DE EXECUÇÃO */}
      <div className="sgp-flex-col-gap-8">
        {isRunning ? (
          <button type="button" className="sgp-btn sgp-module-action-btn sgp-module-action-btn-error" onClick={pauseAutomation}>
            ⏸ Pausar Automação
          </button>
        ) : (
          <button type="button" className="sgp-btn pulsing-btn-accent sgp-module-action-btn sgp-module-action-btn-accent" onClick={() => startAutomation(contractId, selectedServices, changePlan, contractTemplate, internetPlan, internetServiceId)}>
            <Icon name="🚀" size={16} /> Lançar Serviços em Lote
          </button>
        )}

        {!isRunning && data.logs.length > 0 && (
          <button type="button" className="sgp-btn sgp-btn-secondary sgp-btn-mini-full" onClick={resetAutomation}>
            Limpar Histórico / Reset
          </button>
        )}
      </div>
    </div>
  );
};
