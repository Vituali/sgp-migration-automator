import React from "react";
import { createRoot } from "react-dom/client";
import { ensureSessionToken } from "../lib/sessionFlags";
import type { UiSettings } from "../lib/storage";
import { initReportMultiSelect } from "./reportMultiSelect";
import Sidebar from "./Sidebar";

import sidebarCss from "./sidebar.css?inline";

const ROOT_ID = "sgp-migration-ext-root";

// Carrega o script de ponte para o Main World
function injectMainScript() {
  const script = document.createElement("script");
  script.src = chrome.runtime.getURL("inject.js");
  (document.head || document.documentElement).appendChild(script);
}

async function init() {
  if (document.getElementById(ROOT_ID)) return;

  const result = (await chrome.storage.local.get("sgp_ui_settings")) as {
    sgp_ui_settings?: UiSettings;
  };
  const isEnabled = result.sgp_ui_settings?.isMasterEnabled !== false;

  if (isEnabled) {
    const token = ensureSessionToken();
    document.documentElement.dataset.sgpToken = token;

    // Suprime console.log em produção; em dev prefixa com timestamp
    (() => {
      if (!import.meta.env.DEV) {
        console.log = () => {};
        console.debug = () => {};
        return;
      }
      const origLog = console.log.bind(console);
      const origWarn = console.warn.bind(console);
      const origError = console.error.bind(console);
      const looksLikeIso = (s: unknown) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(s);
      console.log = (...args: unknown[]) => {
        if (args.length > 0 && looksLikeIso(args[0])) return origLog(...args);
        return origLog(new Date().toISOString(), ...args);
      };
      console.warn = (...args: unknown[]) => {
        if (args.length > 0 && looksLikeIso(args[0])) return origWarn(...args);
        return origWarn(new Date().toISOString(), ...args);
      };
      console.error = (...args: unknown[]) => {
        if (args.length > 0 && looksLikeIso(args[0])) return origError(...args);
        return origError(new Date().toISOString(), ...args);
      };
    })();

    injectMainScript();
  }

  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      window.location.reload();
    }
  });

  const root = document.createElement("div");
  root.id = ROOT_ID;

  const shadowRoot = root.attachShadow({ mode: "open" });
  const appContainer = document.createElement("div");
  appContainer.id = "sgp-migration-app";
  shadowRoot.appendChild(appContainer);

  // Create style element for the shadow root
  const styleEl = document.createElement("style");
  styleEl.textContent = sidebarCss;
  shadowRoot.appendChild(styleEl);

  document.body.appendChild(root);

  const reactRoot = createRoot(appContainer);
  reactRoot.render(
    <React.StrictMode>
      <Sidebar />
    </React.StrictMode>
  );

  initReportMultiSelect();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
