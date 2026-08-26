export interface ServicosData {
  contractId: string;
  internetServiceId?: string;
  servicesQueue: string[];
  activeService: string | null;
  status: "idle" | "running" | "completed" | "error";
  logs: string[];
  isServiceFormSubmitted: boolean;
  timestamp: number;
  changePlan?: boolean;
  contractTemplate?: string;
  internetPlan?: string;
  planChanged?: boolean;
}

export interface AvailableService {
  id: string;
  label: string;
  price: string;
  description?: string;
}

export interface ServicePreset {
  id: string;
  label: string;
  icon: string;
  category?: "residencial" | "comercial";
  services: string[];
  contractTemplate: string;
  internetPlan: string;
}

export interface ServicosSavedConfig {
  selectedPresetId: string;
  selectedServices: string[];
  changePlan: boolean;
  contractTemplate: string;
  internetPlan: string;
}
