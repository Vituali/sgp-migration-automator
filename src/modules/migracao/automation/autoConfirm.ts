import { SELECTORS } from "../../../lib/selectors";
import { clickOrSimulate } from "../../../lib/sgp";
import type { MigrationData, StepId } from "../../../types/migration";

export function tryAutoConfirmCollection(
  data: MigrationData,
  handleConfirmGathered: () => void
): boolean {
  const hasRequiredData =
    data.loginOriginal && data.serial && data.oltNome && data.templateNome;

  if (!hasRequiredData) {
    if (window._auto_confirm_timer) {
      delete window._auto_confirm_timer;
    }
    return false;
  }

  if (!window._auto_confirm_timer) {
    window._auto_confirm_timer = true;
    setTimeout(() => {
      delete window._auto_confirm_timer;
      handleConfirmGathered();
    }, 3000);
    return true;
  }

  return false;
}

export async function tryAutoConfirmProvision(
  data: MigrationData,
  updateData: (d: Partial<MigrationData>) => Promise<MigrationData>
): Promise<boolean> {
  const btn = document.querySelector(
    SELECTORS.destinoAuth.btnCadastrar
  ) as HTMLElement;
  if (!btn) return false;

  const completed = Array.from(
    new Set([...(data.completedSteps || []), "auth_onu"])
  ) as StepId[];
  await updateData({
    completedSteps: completed,
    status: "destino_provisionando",
  });
  await clickOrSimulate(
    btn,
    "Confirmar Cadastro",
    SELECTORS.destinoAuth.btnCadastrar
  );
  return true;
}

export function tryAutoSetFixedIp(
  data: MigrationData,
  handleSetFixedIp: () => void
): { fieldFound: boolean; redirected: boolean } {
  const hasField = document.querySelector(SELECTORS.destinoIp.ip);
  if (hasField) {
    handleSetFixedIp();
    return { fieldFound: true, redirected: false };
  }

  window.location.href = `http://201.158.20.53:8000/admin/servicos/internet/${data.servicoIdDestino}/?tab=0`;
  return { fieldFound: false, redirected: true };
}

export function tryAutoSearchOnu(handleSearchOnu: () => void): boolean {
  handleSearchOnu();
  return true;
}

export async function tryAutoNavigateToActivation(): Promise<boolean> {
  const btn = document.querySelector('a[href*="/status/add/"]') as HTMLElement;
  if (!btn) return false;
  await clickOrSimulate(
    btn,
    "Navegar para Ativação",
    'a[href*="/status/add/"]'
  );
  return true;
}

export function tryAutoActivate(handleActivate: () => void): boolean {
  handleActivate();
  return true;
}
