export interface VigiaResult {
  isOnline: boolean;
  elapsedSeconds: number;
}

export function checkOnlineStatus(): VigiaResult {
  const statusConn = document.getElementById("statusconn");
  const onlineH1 = statusConn?.querySelector("h1");
  const isOnline =
    !!onlineH1 && onlineH1.innerText.toLowerCase().includes("online");
  return { isOnline, elapsedSeconds: 0 };
}

export function buildServiceInfoUrl(servicoIdDestino: string): string {
  const baseUrl = window.location.href.split("?")[0];
  if (servicoIdDestino) {
    return `http://201.158.20.53:8000/admin/servicos/internet/${servicoIdDestino}/?tab=1`;
  }
  return baseUrl + (baseUrl.endsWith("/") ? "?tab=1" : "/?tab=1");
}

export function createVigiaTimer(
  callback: () => void,
  delayMs = 35000
): number {
  return window.setTimeout(callback, delayMs);
}
