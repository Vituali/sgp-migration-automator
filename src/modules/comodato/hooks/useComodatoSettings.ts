import { useEffect, useState } from "react";
import { storage, type UiSettings } from "../../../lib/storage";

export const useComodatoSettings = (
  setSelectedOption: (id: string | null) => void
): { uiSettings: UiSettings | null } => {
  const [uiSettings, setUiSettings] = useState<UiSettings | null>(null);

  useEffect(() => {
    let isMounted = true;

    sessionStorage.removeItem("sgp_search_in_progress");

    const loadSettings = async () => {
      const settings = await storage.getUiSettings();
      if (settings && isMounted) {
        setUiSettings(settings);
        if (settings.comodatoOption) {
          setSelectedOption(settings.comodatoOption);
        }
      }
    };

    loadSettings();

    const handleStorageChange = (
      changes: { [key: string]: chrome.storage.StorageChange },
      areaName: string
    ) => {
      if (areaName !== "local" || !isMounted) return;
      if (changes.sgp_ui_settings) {
        const nextUi = changes.sgp_ui_settings.newValue as UiSettings;
        if (nextUi) {
          setUiSettings(nextUi);
          if (nextUi.comodatoOption) setSelectedOption(nextUi.comodatoOption);
        }
      }
    };

    chrome.storage.onChanged.addListener(handleStorageChange);

    return () => {
      isMounted = false;
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, [setSelectedOption]);

  return { uiSettings };
};
