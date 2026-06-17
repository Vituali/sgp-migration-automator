export function getClientIdFromPage(): string | null {
  const match = window.location.pathname.match(/\/cliente\/(\d+)/);
  return match?.[1] || null;
}

export function getContractIdFromPage(): string | undefined {
  const match = window.location.pathname.match(/\/contrato\/(\d+)/);
  return match?.[1] || undefined;
}

export function getDialogContractId(): string | undefined {
  const dialogLink = document.querySelector('a[id^="dialog_status_link_"]');
  if (dialogLink) {
    return dialogLink.getAttribute("data-id") || undefined;
  }
  return undefined;
}
