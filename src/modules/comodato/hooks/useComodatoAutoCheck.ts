import { useCallback, useEffect, useRef, useState } from "react";
import { DESTINO } from "../../../lib/constants";
import { sgp } from "../../../lib/sgp";
import type { UiSettings } from "../../../lib/storage";
import { toast } from "../../../lib/toast";
import type { MigrationData } from "../../../types/migration";
import {
  doesComodatoMatchSuggestion,
  findComodatoByContractOffset,
} from "../automation/comodatoCheck";
import { getClientIdFromPage } from "../automation/comodatoDomUtils";
import {
  extractSearchTerm,
  searchClienteDestino,
} from "../automation/comodatoSearch";

export const useComodatoAutoCheck = (
  collectedData: MigrationData | null,
  uiSettings: UiSettings | null,
  handleFinishComodato: (statusOverride?: string) => Promise<void>
) => {
  const [comodatoCheckStatus, setComodatoCheckStatus] = useState<
    "idle" | "checking" | "launched" | "not_launched"
  >("idle");
  const [hasAttemptedCollect, setHasAttemptedCollect] = useState(false);
  // Incrementado pelo timer de re-verificação para forçar o efeito re-rodar
  const [reCheckTrigger, setReCheckTrigger] = useState(0);
  const reCheckIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const prevClienteIdOrigemRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (collectedData?.clienteIdOrigem !== prevClienteIdOrigemRef.current) {
      prevClienteIdOrigemRef.current = collectedData?.clienteIdOrigem;
      setHasAttemptedCollect(false);
    }
  }, [collectedData?.clienteIdOrigem]);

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

    const activeContractId =
      collectedData.contratoIdOrigem || collectedData.searchContractId;
    if (!activeContractId) return false;

    const checkKey = `comodato_already_checked_${activeContractId}`;
    const cachedStatus = sessionStorage.getItem(checkKey);
    if (cachedStatus) {
      return (
        comodatoCheckStatus === "checking" || comodatoCheckStatus === "launched"
      );
    }

    const hasData = !!(
      collectedData.documentoCliente || collectedData.loginOriginal
    );

    if (hasData || !hasAttemptedCollect) {
      return true;
    }

    return false;
  }, [
    collectedData,
    uiSettings?.autoSkipIfComodatoLaunched,
    comodatoCheckStatus,
    hasAttemptedCollect,
  ]);

  useEffect(() => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem || !collectedData) return;

    const isSearchInProgress =
      sessionStorage.getItem("sgp_search_in_progress") === "true";
    if (isSearchInProgress) return;

    const isClientPage =
      window.location.pathname.includes("/edit/") ||
      window.location.pathname.includes("/contratos/") ||
      window.location.pathname.includes("/vendas/");
    if (!isClientPage) return;

    const activeContractId =
      collectedData.contratoIdOrigem || collectedData.searchContractId;
    if (!activeContractId) return;

    const urlClientId = getClientIdFromPage();
    if (
      urlClientId &&
      collectedData.clienteIdOrigem &&
      urlClientId !== collectedData.clienteIdOrigem
    ) {
      return;
    }

    const checkKey = `comodato_already_checked_${activeContractId}`;

    const checkExisting = async () => {
      const cachedStatus = sessionStorage.getItem(checkKey);

      if (cachedStatus) {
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
        if (cachedStatus === "checking") {
          return;
        }
      }

      if (!collectedData.documentoCliente && !collectedData.loginOriginal)
        return;

      setComodatoCheckStatus("checking");
      sessionStorage.setItem(checkKey, "checking");

      const search = extractSearchTerm(
        collectedData.documentoCliente,
        collectedData.loginOriginal
      );

      if (!search) {
        setComodatoCheckStatus("not_launched");
        sessionStorage.setItem(checkKey, "not_launched");
        return;
      }

      const baseUrlDestino = DESTINO;
      const origContractId = Number(activeContractId);

      const targetClientId = await searchClienteDestino(
        search,
        baseUrlDestino,
        {
          clienteIdOrigem: collectedData.clienteIdOrigem,
          contratoIdOrigem: activeContractId,
          nomeCliente: collectedData.nomeCliente,
          documentoCliente: collectedData.documentoCliente,
        }
      );

      if (!targetClientId) {
        // Cliente não encontrado no .53 — não bloquear a fila
        console.warn(
          `[Comodato AutoCheck] Cliente não encontrado no .53 para contrato ${activeContractId}. Busca: "${search}"`
        );
        toast.warning(
          `Contrato ${activeContractId}: cliente não localizado no .53. Verifique manualmente.`,
          5000
        );
        setComodatoCheckStatus("not_launched");
        sessionStorage.setItem(checkKey, "not_launched");
        return;
      }

      try {
        const checkResult = await sgp.checkExistingComodatos(
          targetClientId,
          baseUrlDestino
        );
        if (
          checkResult.success &&
          checkResult.comodatosRaw &&
          checkResult.comodatosRaw.length > 0
        ) {
          const matchedComodato = findComodatoByContractOffset(
            checkResult.comodatosRaw,
            origContractId,
            collectedData.nomeCliente || "desconhecido"
          );

          if (matchedComodato) {
            const status = (matchedComodato.status || "").toUpperCase();
            const isAlreadyLaunched =
              status.includes("ATIVO") || status.includes("FINALIZADO");

            // Comparar com o palpite
            const suggestionCheck = doesComodatoMatchSuggestion(
              matchedComodato,
              collectedData.suggestedEquipment
            );

            let msg = `Contrato ${activeContractId}: comodato já existe no .53 (${matchedComodato.status})`;
            if (suggestionCheck.matches) {
              msg += ` ✅ ${suggestionCheck.details}`;
            } else {
              msg += ` ⚠️ ${suggestionCheck.details}`;
            }

            if (status.includes("ABERTO")) {
              msg +=
                " | ⚠️ COMODATO ABERTO! É necessário ativar o comodato no .53 antes de prosseguir.";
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
        toast.success(
          `Contrato ${activeContractId}: nenhum comodato encontrado ✅`,
          3000
        );
        setComodatoCheckStatus("not_launched");
        sessionStorage.setItem(checkKey, "not_launched");
      } catch (e) {
        const errMsg = e instanceof Error ? e.message : String(e);
        console.error(
          "[Comodato AutoCheck] Erro ao verificar comodatos existentes:",
          errMsg
        );
        toast.warning(
          `Contrato ${activeContractId}: verificação falhou (${errMsg.slice(0, 60)})`,
          4000
        );
        setComodatoCheckStatus("not_launched");
        sessionStorage.setItem(checkKey, "not_launched");
      }
    };

    checkExisting();
  }, [collectedData, handleFinishComodato, reCheckTrigger]);

  // Re-verificação periódica: após lançar o comodato no .53, o status no .35
  // fica cacheado como "not_launched" (verificado antes do lançamento).
  // Este timer limpa o cache e dispara uma nova verificação a cada 40s até
  // detectar o comodato como ATIVO e avançar a fila automaticamente.
  useEffect(() => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem || !collectedData) return;
    if (uiSettings?.autoSkipIfComodatoLaunched === false) return;
    // Só re-verifica quando o status atual é "not_launched" (já checou uma vez)
    if (comodatoCheckStatus !== "not_launched") return;

    const activeContractId =
      collectedData.contratoIdOrigem || collectedData.searchContractId;
    if (!activeContractId) return;

    const checkKey = `comodato_already_checked_${activeContractId}`;

    console.log(
      `[Comodato AutoCheck] Iniciando re-verificação periódica para contrato ${activeContractId} (40s)`
    );

    reCheckIntervalRef.current = setInterval(() => {
      const cachedStatus = sessionStorage.getItem(checkKey);
      // Só re-verifica se ainda está em not_launched (não foi alterado por outra ação)
      if (cachedStatus === "not_launched") {
        console.log(
          `[Comodato AutoCheck] Re-verificando contrato ${activeContractId} no .53...`
        );
        sessionStorage.removeItem(checkKey); // limpa cache para re-executar
        setReCheckTrigger((v) => v + 1); // dispara o efeito principal
      } else {
        // Cache mudou (comodato foi lançado ou outra ação) — para o timer
        if (reCheckIntervalRef.current) {
          clearInterval(reCheckIntervalRef.current);
          reCheckIntervalRef.current = null;
        }
      }
    }, 40000);

    return () => {
      if (reCheckIntervalRef.current) {
        clearInterval(reCheckIntervalRef.current);
        reCheckIntervalRef.current = null;
      }
    };
  }, [collectedData, comodatoCheckStatus, uiSettings?.autoSkipIfComodatoLaunched]);

  return {
    comodatoCheckStatus,
    shouldBlockRedirectForCheck,
    hasAttemptedCollect,
    setHasAttemptedCollect,
  };
};
