export const SELECTORS = {
  // SGP ORIGEM (.35) — Tela: /admin/servicos/internet/<ID>/
  origem: {
    login: "span.blue_bold", // primeiro
    serial: "#id_servicoi-serial",
    wifiSsid: "#id_servicoi-wifi_ssid",
    wifiPassword: "#id_servicoi-wifi_password",
    wifiSsid5: "#id_servicoi-wifi_ssid_5",
    wifiPassword5: "#id_servicoi-wifi_password_5",
    btnCancel: 'a[href*="/status/add/"].button.green',
    btnAlterLogin: 'a[href*="/login/change/"].button.rosy',
    btnEditOnu:
      '#detalhes a[href*="/admin/network/onu/"][href*="/edit/"].button.rosy, a[href*="/admin/network/onu/"][href*="/edit/"].button.rosy',
    contractLink:
      'table.tablelistclientecontratocentralacesso a[href*="/admin/servicos/internet/"]',
    serviceStatus: '#box span[style*="float: right"] .tbold, .badge.badge_3',
  },

  // SGP ORIGEM (.35) — Tela: /admin/network/onu/<ID>/edit/
  origemOnu: {
    template: "#id_onutemplate",
    ident: "#id_ident",
    onuLogin: "#id_onu_login",
    onuPassword: "#id_onu_password",
    wifiSsid: "#id_onu_wifi_ssid, #id_wifi_ssid, #id_wifi_ssid_24",
    wifiPassword:
      "#id_onu_wifi_password, #id_wifi_password, #id_wifi_password_24",
    wifiSsid5:
      "#id_onu_wifi_ssid5, #id_onu_wifi_ssid_5, #id_wifi_ssid_5, #id_wifi_ssid_5g",
    wifiPassword5:
      "#id_onu_wifi_password5, #id_onu_wifi_password_5, #id_wifi_password_5, #id_wifi_password_5g",
    wifiChannel:
      "#id_onu_wifi_channel, #id_wifi_channel, #id_wifi_channel_24, #id_servicoi-wifi_channel",
    wifiChannel5:
      "#id_onu_wifi_channel5, #id_onu_wifi_channel_5, #id_wifi_channel5, #id_wifi_channel_5, #id_wifi_channel_5g, #id_servicoi-wifi_channel_5",
    btnDeauth:
      '#detalhes a[href*="/deauth/"].button.yellow, a[href*="/deauth/"].button.yellow',
  },

  // SGP ORIGEM (.35) — Tela: /status/add/
  origemCancel: {
    status: "#id_status",
    motivo: "#id_motivo",
    note: "#id_note, #id_obs, #id_history",
    btnSave: 'input[type="submit"]',
  },

  // SGP ORIGEM (.35) — Tela: /login/change/
  origemLogin: {
    login:
      '#id_newlogin, #id_login, #id_username, #id_user-login, input[name="newlogin"], input[name="login"]',
    btnSave: 'input[type="submit"], button[type="submit"]',
  },

  // SGP DESTINO (.53) — Tela: /admin/servicos/internet/<ID>/ ou /admin/network/onu/<ID>/detail/
  destino: {
    btnFttxDetail: 'a[href*="/admin/network/onu/"][href*="/detail/"]',
    oltSelect:
      '#olt-id, #id_olt, #id_filter_olt, select[name="olt"], select[name="filter_olt"]',
    unauthTable:
      "table.tablelistunauth, table.tablelist, .table-unauth, #table-unauth",
    unauthLinks: 'a[href*="/auth/onu/"]',
    btnRefreshUnauth: 'a.button.white[onclick*="unauth_olt"]',
  },

  // SGP DESTINO (.53) — Tela: /admin/network/olt/<ID>/auth/onu/
  destinoAuth: {
    pon: "#id_pon",
    template: "#id_onutemplate",
    phyAddr: "#id_phy_addr",
    serviceAutocomplete: "#id_service-autocomplete",
    serviceHidden: "#id_service",
    wifiSsid: "#id_onu_wifi_ssid, #id_wifi_ssid, #id_wifi_ssid_24",
    wifiPassword:
      "#id_onu_wifi_password, #id_wifi_password, #id_wifi_password_24",
    wifiSsid5:
      "#id_onu_wifi_ssid5, #id_onu_wifi_ssid_5, #id_wifi_ssid_5, #id_wifi_ssid_5g",
    wifiPassword5:
      "#id_onu_wifi_password5, #id_onu_wifi_password_5, #id_wifi_password_5, #id_wifi_password_5g",
    wifiChannel:
      '#id_onu_wifi_channel, #id_wifi_channel, #id_wifi_channel_24, select[name="wifi_channel"]',
    wifiChannel5:
      '#id_onu_wifi_channel5, #id_onu_wifi_channel_5, #id_wifi_channel5, #id_wifi_channel_5, #id_wifi_channel_5g, #id_onu_wifi_channel_5, select[name="wifi_channel_5"]',
    onuLogin: "#id_onu_login",
    onuPassword: "#id_onu_password",
    mode: "#id_mode, #id_onu_mode, #id_modo_acesso",
    description: "#id_description",
    ip: "#id_servicoi-ip",
    btnCadastrar:
      'input[type="submit"][value*="Cadastrar"], input[type="submit"][value*="Salvar"], input[type="submit"][value*="Autorizar"], button[type="submit"].btn-primary',
  },

  // TL1
  // SGP DESTINO (.53) — Tela: /status/add/
  destinoActivate: {
    status: "#id_status",
    note: "#id_note, #id_obs, #id_history",
    btnSave: 'input[type="submit"]',
  },

  tl1: {
    btnAdd: 'a[href*="/tl1/cmd/"][href*="action=add"].button.gray',
  },

  // SGP DESTINO (.53) — Tela: /admin/servicos/internet/<ID>/ip/add/
  destinoIp: {
    ip: "#id_servicoi-ip",
    btnSave:
      '.add_content_buttons input[type="submit"], input[type="submit"].button.green, input[type="submit"][value*="Salvar"]',
  },

  // Reset ONU
  resetOnu: {
    btnReset: 'a[href*="/reset/"].button.orange',
  },
};
