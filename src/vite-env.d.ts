/// <reference types="vite/client" />

declare module '*.css?inline' {
  const content: string;
  export default content;
}

declare global {
  interface Window {
    _login_warned_1?: boolean;
    _duplicate_migrated_warned?: boolean;
    _duplicate_active_warned?: boolean;
    _service_issue_warned?: boolean;
    _start_migration_timer_started?: number;
    _offline_warned_list?: boolean;
    _linked_warned?: boolean;
    _status_warned?: boolean;
    _provision_timer_started?: number;
    _fttx_timer_started?: number;
    _tl1_wait_started?: number;
    _pending_refresh_set?: boolean;
    _auto_confirm_timer?: boolean;
    _offline_alert_played?: boolean;
    _auth_fill_triggered?: boolean;
    _status_warned_destino?: boolean;
    _fttx_timer_started_comodato?: number;
    _comodato_warned?: boolean;
    _status_warned_origem?: boolean;
    _status_warned_destino_comodato?: boolean;
    _isDeauthing?: boolean;
    _sgp_auth_filling?: boolean;
    _servico_filled?: boolean;
    _servico_processed?: boolean;
    _kit_choice_clicked?: boolean;
    _comodato_filled?: boolean;
    _search_attempted_list?: boolean;
  }
}
export {};
