import { useEffect, useRef, useState } from "react";
import { getFlag, setFlag } from "../../../lib/sessionFlags";
import type { UiSettings } from "../../../lib/storage";
import { toast } from "../../../lib/toast";
import type { MigrationData } from "../../../types/migration";
import { getDocument } from "../utils/comodatoDomHelpers";

export const useComodatoAutomation = (
  collectedData: MigrationData | null,
  uiSettings: UiSettings | null,
  screen: string,
  handleFillComodato: () => void
) => {
  const [isAutomating, setIsAutomating] = useState(false);
  const isAutomatingRef = useRef(false);
  const checkIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (
      !uiSettings?.isFullyAutomatic ||
      !uiSettings?.isEnabled ||
      !uiSettings?.isMasterEnabled ||
      isAutomatingRef.current
    )
      return;

    isAutomatingRef.current = true;

    const runAutomation = async () => {
      if (!window.location.host.includes("53")) return;

      if (
        screen === "unknown" &&
        window.location.pathname.includes("/admin/cliente/list/")
      ) {
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get("cpf") || urlParams.get("documento")) {
          const links = Array.from(
            document.querySelectorAll('a[href*="/contratos/"]')
          ) as HTMLAnchorElement[];
          if (links.length === 1) {
            setIsAutomating(true);
            links[0].click();
          }
        }
      }

      if (
        screen === "unknown" &&
        (window.location.pathname.includes("/contratos/") ||
          window.location.pathname.includes("/edit/"))
      ) {
        const btnVendas = document.getElementById("vendasdo");
        if (btnVendas && !window.location.pathname.includes("/vendas/")) {
          setIsAutomating(true);
          btnVendas.click();
        }
      }

      if (window.location.pathname.includes("/vendas/")) {
        const activeContractId =
          collectedData?.contratoIdOrigem || collectedData?.searchContractId;
        const savedContractId = sessionStorage.getItem(
          "comodato_saved_contract_id"
        );

        if (savedContractId && savedContractId === String(activeContractId)) {
          return;
        }

        const btnCadastrar = document.querySelector(
          "a.button.green.kitinstalacao_choice"
        ) as HTMLElement;
        if (btnCadastrar && !getFlag("kitChoiceClicked")) {
          setFlag("kitChoiceClicked", true);
          setIsAutomating(true);
          btnCadastrar.click();
        }
      }

      if (screen === "comodato_add") {
        const doc = getDocument();
        const form =
          doc.getElementById("comodato_form") || doc.querySelector("form");
        if (form && !form.hasAttribute("data-save-listener")) {
          form.setAttribute("data-save-listener", "true");
          form.addEventListener("submit", () => {
            const activeContractId =
              collectedData?.contratoIdOrigem ||
              collectedData?.searchContractId;
            if (activeContractId) {
              sessionStorage.setItem(
                "comodato_saved_contract_id",
                String(activeContractId)
              );
            }
          });
        }

        if (getFlag("comodatoFilled")) return;

        setIsAutomating(true);

        const startCheck = Date.now();
        const interval = setInterval(() => {
          const currentDoc = getDocument();

          if (collectedData?.nomeCliente) {
            const docText = (
              currentDoc.body?.innerText ||
              currentDoc.documentElement?.innerText ||
              ""
            ).toUpperCase();
            const expectedName = (collectedData.nomeCliente || "")
              .toUpperCase()
              .trim();

            const nameParts = expectedName
              .split(/\s+/)
              .filter((p: string) => p.length > 2);
            const firstName = nameParts[0] || "";
            const secondName = nameParts[1] || "";

            const selectCliente = currentDoc.getElementById(
              "id_cliente"
            ) as HTMLSelectElement;
            const select2Cliente = currentDoc.getElementById(
              "select2-id_cliente-container"
            );
            let actualClientText = "";
            if (select2Cliente) {
              actualClientText = (
                select2Cliente.textContent || ""
              ).toUpperCase();
            } else if (
              selectCliente &&
              selectCliente.selectedOptions.length > 0
            ) {
              actualClientText = (
                selectCliente.selectedOptions[0].text || ""
              ).toUpperCase();
            }

            const hasExpectedName =
              docText.includes(expectedName) ||
              (firstName &&
                secondName &&
                docText.includes(firstName) &&
                docText.includes(secondName)) ||
              (actualClientText &&
                firstName &&
                actualClientText.includes(firstName));

            if (
              !hasExpectedName &&
              (docText.includes("ADICIONAR COMODATO") ||
                docText.includes("COMODATO"))
            ) {
              clearInterval(interval);
              setFlag("comodatoFilled", true);
              toast.error(
                `BLOQUEIO DE SEGURANÇA: Esta página pertence a outro cliente! Esperado: ${expectedName}`,
                15000
              );
              setIsAutomating(false);
              isAutomatingRef.current = false;
              return;
            }
          }

          const selectContrato = currentDoc.getElementById(
            "id_contrato"
          ) as HTMLSelectElement;
          const selectLocal = currentDoc.getElementById(
            "id_comodatoitens_set-0-local_estoque"
          ) as HTMLSelectElement;
          const selectProduto = currentDoc.getElementById(
            "id_comodatoitens_set-0-produto"
          ) as HTMLSelectElement;

          if (selectContrato) selectContrato.removeAttribute("aria-hidden");
          if (selectLocal) selectLocal.removeAttribute("aria-hidden");
          if (selectProduto) selectProduto.removeAttribute("aria-hidden");

          const isReady =
            selectContrato &&
            selectLocal &&
            selectProduto &&
            Array.from(selectContrato.options).some((o) => o.value !== "") &&
            Array.from(selectLocal.options).some((o) => o.value !== "") &&
            Array.from(selectProduto.options).some((o) => o.value !== "");

          if (isReady) {
            clearInterval(interval);
            setFlag("comodatoFilled", true);
            handleFillComodato();
          } else if (Date.now() - startCheck > 10000) {
            clearInterval(interval);
            setFlag("comodatoFilled", true);
            handleFillComodato();
          }
        }, 50);

        checkIntervalRef.current = interval;
      }
    };

    runAutomation();
  }, [screen, uiSettings, collectedData, handleFillComodato]);

  return { isAutomating };
};
