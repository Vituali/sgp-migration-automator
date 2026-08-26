import { useCallback, useEffect, useRef, useState } from "react";
import { DESTINO } from "../../../lib/constants";
import { sgp } from "../../../lib/sgp";
import { storage, type UiSettings } from "../../../lib/storage";
import { toast } from "../../../lib/toast";
import type { MigrationData } from "../../../types/migration";
import { doesComodatoMatchSuggestion, findComodatoByContractOffset } from "../automation/comodatoCheck";
import { getClientIdFromPage } from "../automation/comodatoDomUtils";
import { extractSearchTerm, searchClienteDestino } from "../automation/comodatoSearch";

export const useComodatoAutoCheck = (collectedData: MigrationData | null, uiSettings: UiSettings | null, handleFinishComodato: (statusOverride?: string) => Promise<void>) => {
  const [comodatoCheckStatus, setComodatoCheckStatus] = useState<"idle" | "checking" | "launched" | "not_launched">("idle");
  const [hasAttemptedCollect, setHasAttemptedCollect] = useState(false);

  const prevContractIdRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    const currentContractId = collectedData?.searchContractId || collectedData?.contratoIdOrigem;
    if (currentContractId !== prevContractIdRef.current) {
      prevContractIdRef.current = currentContractId;
      setHasAttemptedCollect(false);
    }
  }, [collectedData?.searchContractId, collectedData?.contratoIdOrigem]);

  useEffect(() => {
    if (!collectedData) {
      sessionStorage.removeItem("comodato_saved_contract_id");
      sessionStorage.removeItem("comodato_active_contract_id");
      setHasAttemptedCollect(false);
    }
  }, [collectedData]);

  const shouldBlockRedirectForCheck = useCallback(() => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem || !collectedData) return false;

    if (uiSettings?.autoSkipIfComodatoLaunched === false) return false;

    const activeContractId = collectedData.contratoIdOrigem || collectedData.searchContractId;
    if (!activeContractId) return false;

    // Só bloqueia a navegação enquanto a verificação está de fato em andamento.
    // Cache velho ("checking") não pode travar a página indefinidamente.
    return comodatoCheckStatus === "checking";
  }, [collectedData, uiSettings?.autoSkipIfComodatoLaunched, comodatoCheckStatus]);

  useEffect(() => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem || !collectedData) return;

    // Config desligada: verificação/avanço automáticos não rodam
    if (uiSettings?.autoSkipIfComodatoLaunched === false) return;

    const isSearchInProgress = sessionStorage.getItem("sgp_search_in_progress") === "true";
    if (isSearchInProgress) return;

    const isClientPage = window.location.pathname.includes("/edit/") || window.location.pathname.includes("/contratos/") || window.location.pathname.includes("/vendas/");
    if (!isClientPage) return;

    const activeContractId = collectedData.contratoIdOrigem || collectedData.searchContractId;
    if (!activeContractId) return;

    const urlClientId = getClientIdFromPage();
    if (urlClientId && collectedData.clienteIdOrigem && urlClientId !== collectedData.clienteIdOrigem) {
      return;
    }

    const checkKey = `comodato_already_checked_${activeContractId}`;

    const checkExisting = async () => {
      const cachedStatus = sessionStorage.getItem(checkKey);

      // "launched"/"not_launched" são definitivos (check único por contrato).
      // "checking" é tratado como stale: a verificação roda novamente.
      if (cachedStatus === "launched") {
        setComodatoCheckStatus("launched");
        setTimeout(() => {
          handleFinishComodato("já lançado");
        }, 1000);
        return;
      }
      if (cachedStatus === "not_launched") {
        setComodatoCheckStatus("not_launched");
        return;
      }

      // Sem documento/login: tenta coletar uma única vez antes de desistir
      if (!collectedData.documentoCliente && !collectedData.loginOriginal) {
        if (!hasAttemptedCollect) {
          setHasAttemptedCollect(true);
          try {
            const collected = await sgp.collectServiceData();
            if (collected.documentoCliente || collected.loginOriginal) {
              const currentData = await storage.getMigrationData();
              const updated = {
                ...(currentData || {}),
                ...collected,
              } as MigrationData;
              await storage.setMigrationData(updated);
              return; // dados completos: o efeito re-roda e segue o fluxo
            }
          } catch (err) {
            console.error("[Comodato AutoCheck] Erro na coleta de dados:", err);
          }
        }
        // Sem dados mesmo após a tentativa: não bloquear e não travar a fila
        setComodatoCheckStatus("not_launched");
        sessionStorage.setItem(checkKey, "not_launched");
        return;
      }

      setComodatoCheckStatus("checking");
      sessionStorage.setItem(checkKey, "checking");

      const search = extractSearchTerm(collectedData.documentoCliente, collectedData.loginOriginal);

      if (!search) {
        setComodatoCheckStatus("not_launched");
        sessionStorage.setItem(checkKey, "not_launched");
        return;
      }

      const baseUrlDestino = DESTINO;
      const origContractId = Number(activeContractId);

      const targetClientId = await searchClienteDestino(search, baseUrlDestino, {
        clienteIdOrigem: collectedData.clienteIdOrigem,
        contratoIdOrigem: activeContractId,
        nomeCliente: collectedData.nomeCliente,
        documentoCliente: collectedData.documentoCliente,
      });

      if (!targetClientId) {
        // Cliente não encontrado no .53 — não bloquear a fila
        console.warn(`[Comodato AutoCheck] Cliente não encontrado no .53 para contrato ${activeContractId}. Busca: "${search}"`);
        toast.warning(`Contrato ${activeContractId}: cliente não localizado no .53. Verifique manualmente.`, 5000);
        setComodatoCheckStatus("not_launched");
        sessionStorage.setItem(checkKey, "not_launched");
        return;
      }

      try {
        const checkResult = await sgp.checkExistingComodatos(targetClientId, baseUrlDestino);
        if (checkResult.success && checkResult.comodatosRaw && checkResult.comodatosRaw.length > 0) {
          const matchedComodato = findComodatoByContractOffset(checkResult.comodatosRaw, origContractId, collectedData.nomeCliente || "desconhecido");

          if (matchedComodato) {
            const status = (matchedComodato.status || "").toUpperCase();
            const isAlreadyLaunched = status.includes("ATIVO") || status.includes("FINALIZADO");

            // Comparar com o palpite
            const suggestionCheck = doesComodatoMatchSuggestion(matchedComodato, collectedData.suggestedEquipment);

            let msg = `Contrato ${activeContractId}: comodato já existe no .53 (${matchedComodato.status})`;
            if (suggestionCheck.matches) {
              msg += ` ✅ ${suggestionCheck.details}`;
            } else {
              msg += ` ⚠️ ${suggestionCheck.details}`;
            }

            if (status.includes("ABERTO")) {
              msg += " | ⚠️ COMODATO ABERTO! É necessário ativar o comodato no .53 antes de prosseguir.";
              toast.warning(msg, 8000);
              setComodatoCheckStatus("not_launched");
              sessionStorage.setItem(checkKey, "not_launched");
            } else if (isAlreadyLaunched) {
              toast.warning(msg, 5000);
              setComodatoCheckStatus("launched");
              sessionStorage.setItem(checkKey, "launched");
              setTimeout(() => {
                handleFinishComodato("já lançado");
              }, 1500);
            } else {
              toast.warning(msg, 5000);
              setComodatoCheckStatus("not_launched");
              sessionStorage.setItem(checkKey, "not_launched");
            }
            return;
          }
        }
        toast.success(`Contrato ${activeContractId}: nenhum comodato encontrado ✅`, 3000);
        setComodatoCheckStatus("not_launched");
        sessionStorage.setItem(checkKey, "not_launched");
      } catch (e) {
        const errMsg = e instanceof Error ? e.message : String(e);
        console.error("[Comodato AutoCheck] Erro ao verificar comodatos existentes:", errMsg);
        toast.warning(`Contrato ${activeContractId}: verificação falhou (${errMsg.slice(0, 60)})`, 4000);
        setComodatoCheckStatus("not_launched");
        sessionStorage.setItem(checkKey, "not_launched");
      }
    };

    checkExisting();
  }, [collectedData, handleFinishComodato, hasAttemptedCollect, uiSettings?.autoSkipIfComodatoLaunched]);

  return {
    comodatoCheckStatus,
    shouldBlockRedirectForCheck,
    hasAttemptedCollect,
    setHasAttemptedCollect,
  };
};
