export type ServiceIssue = "offline" | "migrated" | null;

export const getServiceIssue = (
  root: Element | Document | null
): ServiceIssue => {
  if (!root) return null;

  const text =
    (root as HTMLElement).innerText?.toLowerCase() ||
    root.textContent?.toLowerCase() ||
    "";

  if (text.includes("migracao sgp") || text.includes("migração sgp")) {
    return "migrated";
  }

  const loginEl = root.querySelector("#id_servicoi-login, span.blue_bold");
  if (loginEl) {
    const loginText = loginEl.textContent?.trim().toLowerCase() || "";
    if (loginText.endsWith("1")) return "migrated";
  }

  const badges = Array.from(
    root.querySelectorAll(
      ".badge.red, .badge, .label-danger, .label-important, .ss_bold_red, .label-warning"
    )
  );
  for (const el of badges) {
    const t = el.textContent?.trim().toLowerCase() || "";
    if (
      t.includes("offline") ||
      t.includes("desconectado") ||
      t.includes("down")
    )
      return "offline";
    if (
      t.includes("cancelado") &&
      (text.includes("migracao sgp") || text.includes("migração sgp"))
    )
      return "migrated";
  }

  return null;
};

export const isOfflineElement = (root: Element | Document | null): boolean => {
  return getServiceIssue(root) !== null;
};

export interface SkipServiceCtx {
  searchId: string | null;
  autoSkip: boolean;
  isFullAuto: boolean;
  hasNext: boolean;
  updateQueueStatus: (id: string, s: string) => Promise<void>;
  handleNextInQueue: () => Promise<void>;
}

export async function skipServiceContract(
  issue: ServiceIssue,
  ctx: SkipServiceCtx
): Promise<void> {
  const isMigrated = issue === "migrated";
  const statusStr = isMigrated ? "já migrado (skipado)" : "offline (skipado)";

  if (ctx.searchId) await ctx.updateQueueStatus(ctx.searchId, statusStr);

  if (ctx.autoSkip && ctx.isFullAuto && ctx.hasNext) {
    setTimeout(() => ctx.handleNextInQueue(), 1500);
  }
}
