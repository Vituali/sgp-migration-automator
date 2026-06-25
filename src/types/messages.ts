import type { MigrationData } from "./migration";

export type BackgroundRequest =
  | { type: "PING" }
  | { type: "GET_TAB_ID" }
  | { type: "OPEN_TAB"; url: string; active?: boolean; data?: MigrationData }
  | { type: "CLOSE_TAB" }
  | { type: "FETCH_AUTOCOMPLETE"; url: string }
  | { type: "FETCH_TEXT"; url: string }
  | { type: "COUNT_ACTIVE_TABS" };

export type BackgroundResponse =
  | { status: "PONG" }
  | { tabId: number | null }
  | { status: "OPENED" | "CLOSED" }
  | { success: boolean; data?: unknown; error?: string }
  | { count: number; finished: number; totalTabs: number };
