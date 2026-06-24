export interface SessionFlags {
  isDeauthing: boolean;
  authFillTriggered: boolean;
  sgpAuthFilling: boolean;
  loginWarned1: boolean;
  serviceIssueWarned: boolean;
  statusWarned: boolean;
  duplicateMigratedWarned: boolean;
  duplicateActiveWarned: boolean;
  startMigrationTimerStarted: number | null;
  provisionTimerStarted: number | null;
  offlineWarnedList: boolean;
  offlineAlertPlayed: boolean;
  pendingRefreshSet: boolean;
  autoConfirmTimer: boolean;
  fttxTimerStarted: number | null;
  tl1ErrorRefreshScheduled: boolean;
  tl1ErrorRefreshAttempted: boolean;
  linkedWarned: boolean;
  kitChoiceClicked: boolean;
  comodatoFilled: boolean;
  tl1TimerStarted: number | null;
  tl1ManualErrorToastShown: boolean;
  servicoFilled: boolean;
  servicoProcessed: boolean;
  planoProcessed: boolean;
}

const defaults: SessionFlags = {
  isDeauthing: false,
  authFillTriggered: false,
  sgpAuthFilling: false,
  loginWarned1: false,
  serviceIssueWarned: false,
  statusWarned: false,
  duplicateMigratedWarned: false,
  duplicateActiveWarned: false,
  startMigrationTimerStarted: null,
  provisionTimerStarted: null,
  offlineWarnedList: false,
  offlineAlertPlayed: false,
  pendingRefreshSet: false,
  autoConfirmTimer: false,
  fttxTimerStarted: null,
  tl1ErrorRefreshScheduled: false,
  tl1ErrorRefreshAttempted: false,
  linkedWarned: false,
  kitChoiceClicked: false,
  comodatoFilled: false,
  tl1TimerStarted: null,
  tl1ManualErrorToastShown: false,
  servicoFilled: false,
  servicoProcessed: false,
  planoProcessed: false,
};

const flags: SessionFlags = { ...defaults };

export function resetFlags(): void {
  Object.assign(flags, defaults);
}

export function setFlag<K extends keyof SessionFlags>(
  key: K,
  value: SessionFlags[K]
): void {
  flags[key] = value;
}

export function getFlag<K extends keyof SessionFlags>(key: K): SessionFlags[K] {
  return flags[key];
}

export { flags };
