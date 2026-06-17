import type { MigrationData, StepId } from "../../../types/migration";
import type { SGPScreen } from "../../../lib/detect";

export interface StepItem {
  id: StepId;
  label: string;
}

export function getModelFlags(serial: string): {
  isFHTT: boolean;
  isNBEL: boolean;
  isSensitiveModel: boolean;
} {
  const upper = (serial || "").toUpperCase();
  const isFHTT = upper.startsWith("FHTT");
  const isNBEL = upper.startsWith("NBEL");
  return { isFHTT, isNBEL, isSensitiveModel: isFHTT || isNBEL };
}

export function buildSteps(data: MigrationData): StepItem[] {
  const { isFHTT, isNBEL, isSensitiveModel } = getModelFlags(data.serial || "");

  return [
    { id: "collect" as StepId, label: "Coleta de dados" },
    { id: "cancel_contract" as StepId, label: "Cancelar contrato no .35" },
    { id: "change_login" as StepId, label: "Alterar login no .35" },
    ...(!isSensitiveModel
      ? [{ id: "edit_onu" as StepId, label: "Editar ONU no .35" }]
      : []),
    { id: "deauth_onu" as StepId, label: "Descadastrar ONU no .35" },
    { id: "find_client_destino" as StepId, label: "Encontrar cliente no .53" },
    { id: "activate_client" as StepId, label: "Ativar o cliente no .53" },
    ...(data.ip
      ? [{ id: "set_fixed_ip" as StepId, label: "Setar IP Fixo no .53" }]
      : []),
    { id: "auth_onu" as StepId, label: "Provisionar no .53" },
    {
      id: "tl1" as StepId,
      label: isFHTT
        ? "Resetar ONU (FHTT)"
        : isNBEL
          ? "Pular TL1 (NBEL)"
          : "Comando TL1 (Alcatel)",
    },
    { id: "check_online" as StepId, label: "Verificar Conexão (Online)" },
  ];
}

export function getCurrentStep(
  steps: StepItem[],
  completedSteps: StepId[],
  screen: SGPScreen,
  data: MigrationData
): StepId | undefined {
  let currentStep = steps.find(
    (s) => !(completedSteps || []).includes(s.id)
  )?.id;

  if (screen === "destino_onu_tl1") currentStep = "tl1";
  if (screen === "destino_status_add") currentStep = "activate_client";
  if (screen === "origem_contrato_cancel") currentStep = "cancel_contract";
  if (screen === "origem_login_change") currentStep = "change_login";
  if (screen === "origem_onu_edit") currentStep = "edit_onu";
  if (screen === "destino_fttx") currentStep = "tl1";
  if (
    screen === "destino_ip_add" &&
    data.ip &&
    !(completedSteps || []).includes("set_fixed_ip")
  )
    currentStep = "set_fixed_ip";

  const isDestino = window.location.host.includes("53");
  if (
    (isDestino && currentStep && currentStep.toString().includes("origem_")) ||
    currentStep === "cancel_contract" ||
    currentStep === "change_login" ||
    currentStep === "edit_onu" ||
    currentStep === "deauth_onu"
  ) {
    currentStep = steps.find(
      (s) =>
        s.id.startsWith("find_client_") ||
        s.id === "activate_client" ||
        s.id === "auth_onu"
    )?.id;
  }

  return currentStep;
}
