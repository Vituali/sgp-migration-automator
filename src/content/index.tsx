import React from "react";
import { createRoot } from "react-dom/client";
import Sidebar from "./Sidebar";
import styles from "./sidebar.css?inline";

const ROOT_ID = "sgp-migration-ext-root";

// Carrega o script de ponte para o Main World
function injectMainScript() {
  const script = document.createElement("script");
  script.src = chrome.runtime.getURL("inject.js");
  (document.head || document.documentElement).appendChild(script);
}

function init() {
  if (document.getElementById(ROOT_ID)) return;
  injectMainScript();

  const root = document.createElement("div");
  root.id = ROOT_ID;

  const shadowRoot = root.attachShadow({ mode: "open" });
  const appContainer = document.createElement("div");
  appContainer.id = "sgp-migration-app";
  shadowRoot.appendChild(appContainer);

  // Create style element for the shadow root
  const styleEl = document.createElement("style");
  styleEl.textContent = styles;
  shadowRoot.appendChild(styleEl);

  document.body.appendChild(root);

  const reactRoot = createRoot(appContainer);
  reactRoot.render(
    <React.StrictMode>
      <Sidebar />
    </React.StrictMode>,
  );
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
