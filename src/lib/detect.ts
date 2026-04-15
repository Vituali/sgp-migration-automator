export type SGPScreen =
  | "origem_servico" // .35 /admin/servicos/internet/<ID>/
  | "origem_onu_edit" // .35 /admin/network/onu/<ID>/edit/
  | "origem_contrato_cancel"
  | "origem_login_change"
  | "destino_servico" // .53 /admin/servicos/internet/<ID>/
  | "destino_fttx" // .53 /admin/network/onu/<ID>/detail/
  | "destino_onu_list" // .53 /admin/network/onu/list/
  | "destino_auth_onu" // .53 /admin/network/olt/<ID>/auth/onu/
  | "destino_onu_tl1" // .53 /admin/network/onu/<ID>/tl1/cmd/
  | "destino_status_add"
  | "destino_cliente_list" // .53 /admin/cliente/list/
  | "destino_cliente" // .53 /admin/cadastro/cliente/ ou /admin/cliente/
  | "origem_cliente" // .35 /admin/cadastro/cliente/<ID>/
  | "unknown";

export function detectScreen(): SGPScreen {
  const host = window.location.host;
  const path = window.location.pathname;

  console.log("[SGP Detect] Host:", host, "Path:", path);

  const isOrigem = host.includes("35");
  const isDestino = host.includes("53");

  if (isOrigem) {
    if (path.includes("/login/change/")) return "origem_login_change";
    if (path.includes("/status/add/")) return "origem_contrato_cancel";
    if (path.match(/\/admin\/network\/onu\/\d+\/edit\//)) return "origem_onu_edit";
    if (path.match(/\/admin\/servicos\/internet\/\d+\/$/) || path.match(/\/admin\/servicos\/internet\/\d+$/)) return "origem_servico";
    if (path.match(/\/admin\/cadastro\/cliente\/\d+\//) || path.match(/\/admin\/cliente\/\d+\/contratos\//)) return "origem_cliente";
  }

  if (isDestino) {
    if (path.includes("/status/add/")) return "destino_status_add";
    if (path.match(/\/admin\/network\/onu\/\d+\/tl1\/cmd\//)) return "destino_onu_tl1";
    if (path.match(/\/admin\/network\/olt\/\d+\/auth\/onu\//)) return "destino_auth_onu";
    if (path.match(/\/admin\/network\/onu\/\d+\/detail\//)) return "destino_fttx";
    if (path.match(/\/admin\/servicos\/internet\/\d+\/$/) || path.match(/\/admin\/servicos\/internet\/\d+$/)) return "destino_servico";
    if (path.match(/\/admin\/network\/onu\/list\//)) return "destino_onu_list";
    if (path.match(/\/admin\/cliente\/list\//)) return "destino_cliente_list";
    if (path.match(/\/admin\/cadastro\/cliente\/\d+\//) || path.match(/\/admin\/cliente\/\d+\//)) return "destino_cliente";
  }

  return "unknown";
}
