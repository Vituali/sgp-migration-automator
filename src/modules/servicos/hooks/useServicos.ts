import { useState, useEffect } from "react";
import { storage } from "../../../lib/storage";
import { toast } from "../../../lib/toast";
import { detectScreen } from "../../../lib/detect";
import {
  setSelect2Service,
  submitServiceForm,
} from "../utils/servicosDomHelpers";
import type { ServicosData } from "../../../types/servicos";

const INITIAL_SERVICOS_DATA: ServicosData = {
  contractId: "",
  servicesQueue: [],
  activeService: null,
  status: "idle",
  logs: [],
  isServiceFormSubmitted: false,
  timestamp: Date.now(),
};

export const useServicos = () => {
  const [data, setData] = useState<ServicosData>(INITIAL_SERVICOS_DATA);
  const screen = detectScreen();

  // Carrega os dados iniciais do storage e escuta alterações
  useEffect(() => {
    let isMounted = true;

    const loadData = async () => {
      const saved = await storage.getServicosData();
      if (saved && isMounted) {
        setData(saved);
      }
    };

    loadData();

    const handleStorageChange = (
      changes: { [key: string]: chrome.storage.StorageChange },
      areaName: string
    ) => {
      if (areaName !== "local" || !isMounted) return;

      chrome.runtime.sendMessage({ type: "GET_TAB_ID" }, (response) => {
        const key = `sgp_servicos_${response?.tabId}`;
        if (changes[key]) {
          setData(
            (changes[key].newValue as ServicosData) || INITIAL_SERVICOS_DATA
          );
        }
      });
    };

    chrome.storage.onChanged.addListener(handleStorageChange);
    return () => {
      isMounted = false;
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, []);

  // Loop de automação observando a página e o estado
  useEffect(() => {
    if (data.status !== "running") return;

    const runLoop = async () => {
      // Caso 1: Estamos na tela de adicionar o serviço genérico
      if (screen === "destino_servico_generico_add") {
        if ((window as unknown as Record<string, boolean>)._servico_filled)
          return;

        const currentActive = data.activeService;
        if (!currentActive) {
          console.warn(
            "[Servicos] Executando em loop mas nenhum serviço ativo definido."
          );
          return;
        }

        // Aguarda um pequeno momento para o Select2 estar pronto
        await new Promise((r) => setTimeout(r, 600));

        (window as unknown as Record<string, boolean>)._servico_filled = true;
        const success = setSelect2Service(currentActive);

        if (success) {
          const logMsg = `Preenchido serviço: ${currentActive}. Realizando cadastro...`;
          const updatedLogs = [...data.logs, logMsg];
          const nextData: ServicosData = {
            ...data,
            logs: updatedLogs,
            isServiceFormSubmitted: true,
            timestamp: Date.now(),
          };
          await storage.setServicosData(nextData);
          setData(nextData);

          // Submete o formulário com pequeno delay
          setTimeout(() => {
            submitServiceForm();
          }, 600);
        } else {
          const logMsg = `Erro: Serviço "${currentActive}" não encontrado nas opções do SGP.`;
          const nextData: ServicosData = {
            ...data,
            status: "error",
            logs: [...data.logs, logMsg],
            timestamp: Date.now(),
          };
          await storage.setServicosData(nextData);
          setData(nextData);
          toast.error(
            `Falha ao selecionar o serviço "${currentActive}". Automação parada.`
          );
        }
      }

      // Caso 2: Não estamos na tela de adicionar, mas a automação estava ativa e acabamos de submeter o formulário com sucesso!
      // Isso indica que o formulário foi enviado e fomos redirecionados de volta!
      else if (data.activeService && data.isServiceFormSubmitted) {
        if ((window as unknown as Record<string, boolean>)._servico_processed)
          return;
        (window as unknown as Record<string, boolean>)._servico_processed =
          true;

        const completedService = data.activeService;
        const remainingQueue = data.servicesQueue.filter(
          (item) => item !== completedService
        );
        const logMsg = `✓ Sucesso: Serviço "${completedService}" cadastrado com sucesso!`;
        const nextActive = remainingQueue.length > 0 ? remainingQueue[0] : null;

        const updatedLogs = [...data.logs, logMsg];

        if (nextActive) {
          const nextData: ServicosData = {
            ...data,
            servicesQueue: remainingQueue,
            activeService: nextActive,
            isServiceFormSubmitted: false,
            logs: [
              ...updatedLogs,
              `Preparando para lançar próximo serviço: ${nextActive}...`,
            ],
            timestamp: Date.now(),
          };

          await storage.setServicosData(nextData);
          setData(nextData);
          toast.success(
            `Serviço ${completedService} lançado! Redirecionando para lançar o próximo...`
          );

          // Redireciona de volta para a tela de cadastro do próximo serviço
          setTimeout(() => {
            window.location.href = `http://201.158.20.53:8000/admin/clientecontrato/${data.contractId}/generico/add/`;
          }, 1000);
        } else {
          // Fila concluída!
          const nextData: ServicosData = {
            ...data,
            servicesQueue: [],
            activeService: null,
            isServiceFormSubmitted: false,
            status: "completed",
            logs: [
              ...updatedLogs,
              "🎉 Todos os serviços foram lançados com sucesso!",
            ],
            timestamp: Date.now(),
          };

          await storage.setServicosData(nextData);
          setData(nextData);
          toast.success(
            "🎉 Todos os serviços digitais foram lançados com sucesso!",
            8000
          );
        }
      }
    };

    runLoop();
  }, [screen, data]);

  // Função para iniciar o lote de automação
  const startAutomation = async (contractId: string, services: string[]) => {
    if (!contractId || isNaN(Number(contractId))) {
      toast.error("Por favor, insira um ID de contrato válido.");
      return;
    }
    if (services.length === 0) {
      toast.error("Selecione pelo menos um serviço digital para lançar.");
      return;
    }

    const firstService = services[0];
    const initialLogs = [
      `Iniciando lote de serviços para o Contrato: ${contractId}`,
      `Fila de serviços definida: ${services.join(", ")}`,
      `Iniciando cadastro do primeiro serviço: ${firstService}...`,
    ];

    const servData: ServicosData = {
      contractId,
      servicesQueue: services,
      activeService: firstService,
      status: "running",
      logs: initialLogs,
      isServiceFormSubmitted: false,
      timestamp: Date.now(),
    };

    await storage.setServicosData(servData);
    setData(servData);
    toast.info("Automação iniciada! Redirecionando...");

    // Redireciona para o formulário de cadastro de serviço genérico do contrato informado
    setTimeout(() => {
      window.location.href = `http://201.158.20.53:8000/admin/clientecontrato/${contractId}/generico/add/`;
    }, 800);
  };

  const pauseAutomation = async () => {
    const pausedData: ServicosData = {
      ...data,
      status: "idle",
      logs: [...data.logs, "⏸ Automação pausada pelo operador."],
      timestamp: Date.now(),
    };
    await storage.setServicosData(pausedData);
    setData(pausedData);
    toast.info("Automação pausada.");
  };

  const resetAutomation = async () => {
    await storage.clearServicosData();
    setData(INITIAL_SERVICOS_DATA);
    toast.success("Histórico e fila de automação limpos.");
  };

  return {
    data,
    screen,
    startAutomation,
    pauseAutomation,
    resetAutomation,
  };
};
