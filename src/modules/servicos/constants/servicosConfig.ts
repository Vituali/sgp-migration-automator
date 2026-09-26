import type { AvailableService, ServicePreset } from "../../../types/servicos";

/**
 * 📋 Catálogo de Serviços Digitais Disponíveis no SGP
 */
export const AVAILABLE_SERVICES: readonly AvailableService[] = [
  { id: "EBOOK_PREMIUM_ATI", label: "Ebook Premium", price: "R$ 24,90" },
  { id: "EBOOK_LIGHT_ATI", label: "Ebook Light", price: "R$ 14,90" },
  { id: "AUDIOBOOK_PREMIUM_ATI", label: "Audiobook Premium", price: "R$ 24,90" },
  { id: "AUDIOBOOK_REGULAR_ATI", label: "Audiobook Regular", price: "R$ 19,90" },
  { id: "AUDIOBOOK_LIGHT_ATI", label: "Audiobook Light", price: "R$ 14,90" },
  { id: "MINIBOOK_ATI", label: "Minibook", price: "R$ 12,90" },
  { id: "COMICBOOK_ATI", label: "Comicbook", price: "R$ 10,90" },
  { id: "NEWS_ATI", label: "News", price: "R$ 8,90" },
] as const;

/**
 * 🗺️ MAP de Presets / Combos Pré-configurados
 *
 * Para cadastrar ou alterar um combo (ex: Combo 1000, Combo 500),
 * basta adicionar uma nova chave no MAP abaixo com seus serviços e templates.
 */
export const SERVICE_PRESETS_MAP: Record<string, ServicePreset> = {
  // 🏠 RESIDENCIAL
  combo_30: {
    id: "combo_30",
    label: "Combo 30 Mega",
    icon: "🌱",
    category: "residencial",
    services: ["EBOOK_LIGHT_ATI", "AUDIOBOOK_LIGHT_ATI", "MINIBOOK_ATI"],
    contractTemplate: "",
    internetPlan: "RESIDENCIAL - FIBRA 30MEGA + LIVRARIA DIGITAL - Pós Pago - Download: 30 Mb, Upload: 30 Mb",
  },
  combo_140: {
    id: "combo_140",
    label: "Combo 140",
    icon: "📡",
    category: "residencial",
    services: ["EBOOK_PREMIUM_ATI", "AUDIOBOOK_REGULAR_ATI", "NEWS_ATI"],
    contractTemplate: "",
    internetPlan: "COMBO RESIDENCIAL 140MEGA + LIVRARIA DIGITAL",
  },
  combo_600: {
    id: "combo_600",
    label: "Combo 600",
    icon: "🚀",
    category: "residencial",
    services: ["EBOOK_PREMIUM_ATI", "AUDIOBOOK_PREMIUM_ATI", "NEWS_ATI"],
    contractTemplate: "CONTRATO RESIDENCIAL 600MEGA",
    internetPlan: "NOVO - COMBO RESIDENCIAL 600MEGA FIDELIDADE + LIVRARIA DIGITAL",
  },

  // 🎮 GAMER (600 Mega)
  // Plano: COMBO RESIDENCIAL 600MEGA GAMER FIDELIDADE + SERVIÇOS DIGITAIS
  // Pós Pago | Download: 600 Mb | Upload: 300 Mb | Valor: R$ 119,90
  combo_600_gamer: {
    id: "combo_600_gamer",
    label: "600 Gamer Fidelidade",
    icon: "🎮",
    category: "residencial",
    services: ["EBOOK_PREMIUM_ATI", "AUDIOBOOK_PREMIUM_ATI", "MINIBOOK_ATI", "NEWS_ATI"],
    contractTemplate: "CONTRATO RESIDENCIAL 600MEGA GAMER",
    internetPlan: "COMBO RESIDENCIAL 600MEGA GAMER FIDELIDADE + SERVIÇOS DIGITAIS.exp.260324 - Pós Pago - Download: 600 Mb, Upload: 300 Mb - Valor R$ 119,90",
  },

  combo_800: {
    id: "combo_800",
    label: "Combo 800",
    icon: "⚡",
    category: "residencial",
    services: ["EBOOK_PREMIUM_ATI", "AUDIOBOOK_PREMIUM_ATI", "COMICBOOK_ATI"],
    contractTemplate: "",
    internetPlan: "COMBO RESIDENCIAL 800MEGA FIDELIDADE",
  },
  combo_920: {
    id: "combo_920",
    label: "Combo 920",
    icon: "💎",
    category: "residencial",
    services: ["EBOOK_PREMIUM_ATI", "AUDIOBOOK_PREMIUM_ATI", "MINIBOOK_ATI", "COMICBOOK_ATI", "NEWS_ATI"],
    contractTemplate: "CONTRATO RESIDENCIAL 920MEGA",
    internetPlan: "NOVO - COMBO RESIDENCIAL 920MEGA",
  },

  // 🏢 COMERCIAL / CORPORATIVO / MEI
  comboMEI_300: {
    id: "comboMEI_300",
    label: "Combo MEI 300MEGA",
    icon: "🏭",
    category: "comercial",
    services: ["EBOOK_PREMIUM_ATI", "AUDIOBOOK_PREMIUM_ATI", "NEWS_ATI"],
    contractTemplate: "CONTRATO MEI 300 MEGA",
    internetPlan: "NOVO - MEI 300MEGA 12 MESES",
  },
  comercial_300_12m: {
    id: "comercial_300_12m",
    label: "Comercial 300M (12M)",
    icon: "📊",
    category: "comercial",
    services: ["EBOOK_PREMIUM_ATI", "AUDIOBOOK_PREMIUM_ATI", "MINIBOOK_ATI", "COMICBOOK_ATI", "NEWS_ATI"],
    contractTemplate: "",
    internetPlan: "NOVO - COMERCIAL 300MEGA 12 MESES + LIVRARIA DIGITAL",
  },
  comercial_300_24m: {
    id: "comercial_300_24m",
    label: "Comercial 300M (24M)",
    icon: "📊",
    category: "comercial",
    services: ["EBOOK_PREMIUM_ATI", "AUDIOBOOK_PREMIUM_ATI", "MINIBOOK_ATI", "COMICBOOK_ATI", "NEWS_ATI"],
    contractTemplate: "",
    internetPlan: "NOVO - COMERCIAL 300MEGA 24 MESES + LIVRARIA DIGITAL",
  },
  corporativo_400_ip_fixo: {
    id: "corporativo_400_ip_fixo",
    label: "Corporativo 400M IP Fixo",
    icon: "🏗️",
    category: "comercial",
    services: ["EBOOK_PREMIUM_ATI", "AUDIOBOOK_PREMIUM_ATI", "MINIBOOK_ATI", "COMICBOOK_ATI", "NEWS_ATI"],
    contractTemplate: "",
    internetPlan: "NOVO - CORPORATIVO 400MEGA IP FIXO + LIVRARIA DIGITAL - Pós Pago - Download: 400 Mb, Upload: 400 Mb - Valor R$ 217,50",
  },
};

/**
 * Lista de Presets gerada dinamicamente a partir do MAP
 */
export const SERVICE_PRESETS: ServicePreset[] = Object.values(SERVICE_PRESETS_MAP);

/**
 * 📄 Modelos de Contratos para Datalist / Select2
 */
export const CONTRACT_TEMPLATES: readonly string[] = [
  // Residencial
  "CONTRATO RESIDENCIAL 600MEGA",
  "CONTRATO RESIDENCIAL 600MEGA GAMER",
  "CONTRATO RESIDENCIAL 800MEGA",
  "CONTRATO RESIDENCIAL 920MEGA",
  // Comercial / PJ / MEI
  "CONTRATO MEI 300 MEGA (5 DISPOSITIVOS)",
  "Contrato PJ 300 MEGA 10 Dispositivos",
  "Contrato PJ 600 MEGA 10 Dispositivos",
  "CONTRATO EMPRESARIAL 300MEGA IP FIXO",
  "CONTRATO EMPRESARIAL 400MEGA IP FIXO",
  // Outros
  "NOVO - MIGRAÇÃO",
  "NOVO - SKEELO",
] as const;

/**
 * 🌐 Planos de Internet para Datalist / Select2
 */
export const INTERNET_PLANS: readonly string[] = [
  // Residencial
  "RESIDENCIAL - FIBRA 30MEGA + LIVRARIA DIGITAL - Pós Pago - Download: 30 Mb, Upload: 30 Mb",
  "RESIDENCIAL ATI - FIBRA 300MEGA",
  "NOVO - COMBO RESIDENCIAL 600MEGA FIDELIDADE",
  "COMBO RESIDENCIAL 600MEGA GAMER FIDELIDADE + SERVIÇOS DIGITAIS.exp.260324 - Pós Pago - Download: 600 Mb, Upload: 300 Mb - Valor R$ 119,90",
  "COMBO RESIDENCIAL 800MEGA FIDELIDADE",
  "NOVO - COMBO RESIDENCIAL 920MEGA",
  // Comercial / PJ / MEI
  "NOVO - MEI 300MEGA 12 MESES",
  "Fibra - NOVO - COMERCIAL 300MEGA 12 MESES + LIVRARIA DIGITAL",
  "Fibra - NOVO - COMERCIAL 300MEGA 24 MESES + LIVRARIA DIGITAL",
  "NOVO - CORPORATIVO 400MEGA IP FIXO + LIVRARIA DIGITAL - Pós Pago - Download: 400 Mb, Upload: 400 Mb - Valor R$ 217,50",
] as const;
