export const ORIGEM = "http://201.158.20.35:8000";
export const DESTINO = "http://201.158.20.53:8000";

export function isOrigem(): boolean {
  return window.location.host.includes("35");
}

export function isDestino(): boolean {
  return window.location.host.includes("53");
}
