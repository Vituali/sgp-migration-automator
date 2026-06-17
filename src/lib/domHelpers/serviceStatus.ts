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
