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
  tl1SendTriggered: boolean;
  servicoFilled: boolean;
  servicoProcessed: boolean;
  planoProcessed: boolean;
  navigatingToTl1: boolean;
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
  tl1SendTriggered: false,
  servicoFilled: false,
  servicoProcessed: false,
  planoProcessed: false,
  navigatingToTl1: false,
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

let sessionToken: string | null = null;

export function ensureSessionToken(): string {
  if (!sessionToken) {
    if (
      typeof crypto !== "undefined" &&
      typeof crypto.randomUUID === "function"
    ) {
      sessionToken = crypto.randomUUID();
    } else {
      sessionToken = "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(
        /[xy]/g,
        (c) => {
          const r = (Math.random() * 16) | 0;
          const v = c === "x" ? r : (r & 0x3) | 0x8;
          return v.toString(16);
        }
      );
    }
  }
  return sessionToken;
}

export function getSessionToken(): string | null {
  return sessionToken;
}

export function validateSessionToken(token: unknown): boolean {
  return token === sessionToken;
}

export { flags };
