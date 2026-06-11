export type SGPScreen =
  | "origem_servico" // .35 /admin/servicos/internet/<ID>/
  | "origem_servico_list" // .35 /admin/servicos/internet/list/
  | "origem_onu_edit" // .35 /admin/network/onu/<ID>/edit/
  | "origem_contrato_cancel"
  | "origem_login_change"
  | "destino_servico" // .53 /admin/servicos/internet/<ID>/
  | "destino_servico_info" // .53 /admin/servicos/internet/<ID>/infodetail/
  | "destino_fttx" // .53 /admin/network/onu/<ID>/detail/
  | "destino_onu_list" // .53 /admin/network/onu/list/
  | "destino_auth_onu" // .53 /admin/network/olt/<ID>/auth/onu/
  | "destino_onu_tl1" // .53 /admin/network/onu/<ID>/tl1/cmd/
  | "destino_status_add"
  | "destino_cliente_list" // .53 /admin/cliente/list/
  | "destino_cliente" // .53 /admin/cadastro/cliente/ ou /admin/cliente/
  | "destino_ip_add" // .53 /admin/servicos/internet/<ID>/ip/add/
  | "origem_cliente" // .35 /admin/cadastro/cliente/<ID>/
  | "comodato_add"
  | "destino_servico_generico_add"
  | "unknown";

export function detectScreen(): SGPScreen {
  const host = window.location.host;
  const path = window.location.pathname;

  const isOrigem = host.includes("35");
  const isDestino = host.includes("53");
  const urlParams = new URLSearchParams(window.location.search);
  const tab = urlParams.get("tab");

  if (isOrigem) {
    if (path.includes("/login/change/")) return "origem_login_change";
    if (path.includes("/status/add/")) return "origem_contrato_cancel";
    if (path.includes("/admin/network/onu/") && path.includes("/edit"))
      return "origem_onu_edit";
    if (path.includes("/admin/servicos/internet/")) {
      if (path.match(/\/internet\/\d+\//)) return "origem_servico";
      return "origem_servico_list";
    }
    if (
      path.includes("/admin/cadastro/cliente/") ||
      path.includes("/admin/cliente/")
    )
      return "origem_cliente";
  }

  if (isDestino) {
    if (
      path.includes("/djadmin/") &&
      window.location.search.includes("extra=estoque/comodato/add")
    )
      return "comodato_add";

    if (path.includes("/status/add/")) return "destino_status_add";
    if (path.includes("/clientecontrato/") && path.includes("/generico/add/"))
      return "destino_servico_generico_add";
    if (path.includes("/tl1/cmd/") || path.includes("/reset/"))
      return "destino_onu_tl1";
    if (path.includes("/auth/onu/")) return "destino_auth_onu";
    if (path.includes("/ip/add/")) return "destino_ip_add";

    // Suporte para abas via parâmetro ?tab ou URL direta
    if (path.includes("/network/onu/") && path.includes("/detail/"))
      return "destino_fttx";
    if (tab === "3" && path.includes("/admin/servicos/internet/"))
      return "destino_fttx";
    if (
      path.includes("/infodetail/") ||
      (path.includes("/admin/servicos/internet/") && tab === "1")
    )
      return "destino_servico_info";

    // NOVO: Detecção por elementos na página (para abas carregadas via AJAX sem mudar URL)
    if (path.includes("/admin/servicos/internet/")) {
      if (path.includes("/list/")) return "unknown"; // Deixa cair nos seletores de lista abaixo

      const activeTab = document.querySelector(
        ".ui-tabs-active a, li.active a, .nav-tabs li.active a"
      );
      const tabText = activeTab?.textContent?.trim() || "";
      if (tabText.includes("FTTx Detalhes")) return "destino_fttx";
      if (tabText.includes("Informações Técnicas"))
        return "destino_servico_info";

      // Se estiver na aba principal (tab=0 ou sem tab)
      if (path.match(/\/internet\/\d+\//) && (tab === "0" || !tab))
        return "destino_servico";

      if (path.match(/\/internet\/\d+\//)) return "destino_servico";
    }

    if (path.includes("/admin/network/onu/list/")) return "destino_onu_list";
    if (path.includes("/admin/cliente/list/")) return "destino_cliente_list";
    if (
      path.includes("/admin/cadastro/cliente/") ||
      path.includes("/admin/cliente/")
    )
      return "destino_cliente";
  }

  return "unknown";
}
