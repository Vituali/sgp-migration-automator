import { useState, useEffect } from "react";
import { storage, type UiSettings } from "../../lib/storage";
import { toast } from "../../lib/toast";

export function useDeveloperMode() {
  const [isDeveloperMode, setIsDeveloperMode] = useState(false);
  const [clickCount, setClickCount] = useState(0);

  useEffect(() => {
    let isMounted = true;
    async function loadSettings() {
      const saved = await storage.getUiSettings();
      if (isMounted) {
        setIsDeveloperMode(
          !!(saved as UiSettings & { isDeveloperMode?: boolean })
            .isDeveloperMode
        );
      }
    }
    loadSettings();

    const handleStorageChange = (
      changes: { [key: string]: chrome.storage.StorageChange },
      areaName: string
    ) => {
      if (areaName !== "local") return;
      if (changes["sgp_ui_settings"]) {
        const nextUi = changes["sgp_ui_settings"].newValue as UiSettings & {
          isDeveloperMode?: boolean;
        };
        if (nextUi && isMounted) {
          setIsDeveloperMode(!!nextUi.isDeveloperMode);
        }
      }
    };
    chrome.storage.onChanged.addListener(handleStorageChange);

    return () => {
      isMounted = false;
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, []);

  const handleVersionClick = async () => {
    const nextCount = clickCount + 1;
    if (nextCount >= 10) {
      const nextDevMode = !isDeveloperMode;
      setIsDeveloperMode(nextDevMode);
      await storage.setUiSettings({ isDeveloperMode: nextDevMode });
      toast.info(
        nextDevMode
          ? "Modo Desenvolvedor Ativado! (Auto ON)"
          : "Modo Desenvolvedor Desativado."
      );
      setClickCount(0);
    } else {
      setClickCount(nextCount);
    }
  };

  return {
    isDeveloperMode,
    setIsDeveloperMode,
    clickCount,
    handleVersionClick,
  };
}
