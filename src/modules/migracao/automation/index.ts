export {
  analyzeTerminal,
  checkIfHasOpticsPower,
  navigateToServiceInfo,
  navigateToTab0,
  getDestinoServiceIdFromUrl,
} from "./terminalMonitor";
export type { TerminalAnalysis } from "./terminalMonitor";
export {
  checkOnlineStatus,
  buildServiceInfoUrl,
  createVigiaTimer,
} from "./vigiaMonitor";
export type { VigiaResult } from "./vigiaMonitor";

export {
  tryAutoEnterContractInList,
  tryAutoClickContratoTab,
  tryFindAndEnterContract,
} from "./origemAutoEnter";

export {
  getCurrentLoginFromPage,
  detectLoginChange,
  detectOnuEditDone,
} from "./origemAutoDetect";

export {
  getDestinoLinkSelectors,
  collectDestinoLinks,
  tryEnterContractInDestino,
} from "./destinoAutoEnter";

export {
  tryAutoConfirmCollection,
  tryAutoConfirmProvision,
  tryAutoSetFixedIp,
  tryAutoSearchOnu,
  tryAutoNavigateToActivation,
  tryAutoActivate,
} from "./autoConfirm";
