import { useEffect, useState } from "react";
import { DESTINO } from "../../../lib/constants";
import { detectScreen } from "../../../lib/detect";
import { select2SetByText } from "../../../lib/select2";
import { getFlag, setFlag } from "../../../lib/sessionFlags";
import { storage } from "../../../lib/storage";
import { toast } from "../../../lib/toast";
import type {
  BackgroundRequest,
  BackgroundResponse,
} from "../../../types/messages";
import type { ServicosData } from "../../../types/servicos";
import {
  setSelect2Service,
  submitServiceForm,
} from "../utils/servicosDomHelpers";

const INITIAL_SERVICOS_DATA: ServicosData = {
  contractId: "",
  servicesQueue: [],
  activeService: null,
  status: "idle",
  logs: [],
  isServiceFormSubmitted: false,
  timestamp: Date.now(),
  changePlan: false,
  contractTemplate: "",
  internetPlan: "",
  planChanged: false,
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

      chrome.runtime.sendMessage<BackgroundRequest, BackgroundResponse>(
        { type: "GET_TAB_ID" },
        (response) => {
          const key = `sgp_servicos_${
            response && "tabId" in response ? response.tabId : null
          }`;
          if (changes[key]) {
            setData(
              (changes[key].newValue as ServicosData) || INITIAL_SERVICOS_DATA
            );
          }
        }
      );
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
        if (getFlag("servicoFilled")) return;

        const currentActive = data.activeService;
        if (!currentActive) {
          console.warn(
            "[Servicos] Executando em loop mas nenhum serviço ativo definido."
          );
          return;
        }

        // Aguarda um pequeno momento para o Select2 estar pronto
        await new Promise((r) => setTimeout(r, 600));

        setFlag("servicoFilled", true);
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
        if (getFlag("servicoProcessed")) return;
        setFlag("servicoProcessed", true);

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
            window.location.href = `${DESTINO}/admin/clientecontrato/${data.contractId}/generico/add/`;
          }, 1000);
        } else {
          // Fila concluída!
          if (data.changePlan && !data.planChanged) {
            const nextData: ServicosData = {
              ...data,
              servicesQueue: [],
              activeService: null,
              isServiceFormSubmitted: false,
              logs: [
                ...updatedLogs,
                "✓ Todos os SVAs cadastrados com sucesso!",
                "Redirecionando para alteração de plano no contrato...",
              ],
              timestamp: Date.now(),
            };

            await storage.setServicosData(nextData);
            setData(nextData);
            toast.success(
              "SVAs lançados! Redirecionando para alterar o plano...",
              4000
            );

            setTimeout(() => {
              const targetId = data.internetServiceId || data.contractId;
              window.location.href = `${DESTINO}/admin/servicos/internet/${targetId}/`;
            }, 1000);
          } else {
            toast.success(
              "🎉 Todos os serviços digitais foram lançados com sucesso!",
              8000
            );
            await storage.clearServicosData();
            setData(INITIAL_SERVICOS_DATA);
          }
        }
      }

      // Caso 3: Estamos na tela do contrato de internet (destino_servico) e precisamos alterar o plano
      else if (
        screen === "destino_servico" &&
        data.changePlan &&
        !data.planChanged &&
        data.servicesQueue.length === 0
      ) {
        if (getFlag("planoProcessed")) return;
        setFlag("planoProcessed", true);

        const updatedLogs = [...data.logs, "Alterando plano do contrato..."];

        const intermediateData: ServicosData = {
          ...data,
          logs: updatedLogs,
          timestamp: Date.now(),
        };
        await storage.setServicosData(intermediateData);
        setData(intermediateData);

        await new Promise((r) => setTimeout(r, 800));

        let hasError = false;

        if (data.contractTemplate) {
          const templateSelect = document.getElementById(
            "id_servicoi-contrato"
          );
          if (templateSelect) {
            select2SetByText("#id_servicoi-contrato", data.contractTemplate);
            updatedLogs.push(
              `✓ Preenchido Modelo do Contrato: "${data.contractTemplate}"`
            );
          } else {
            hasError = true;
            updatedLogs.push(
              "❌ Erro: Seletor de Modelo de Contrato não encontrado."
            );
          }
        }

        if (data.internetPlan) {
          const planSelect = document.getElementById(
            "id_servicoi-planointernet"
          );
          if (planSelect) {
            select2SetByText("#id_servicoi-planointernet", data.internetPlan);
            updatedLogs.push(
              `✓ Preenchido Plano de Internet: "${data.internetPlan}"`
            );
          } else {
            hasError = true;
            updatedLogs.push(
              "❌ Erro: Seletor de Plano de Internet não encontrado."
            );
          }
        }

        if (hasError) {
          const nextData: ServicosData = {
            ...data,
            status: "error",
            logs: updatedLogs,
            timestamp: Date.now(),
          };
          await storage.setServicosData(nextData);
          setData(nextData);
          toast.error("Erro ao preencher dados do plano de internet.");
        } else {
          const nextData: ServicosData = {
            ...data,
            planChanged: true,
            logs: updatedLogs,
            timestamp: Date.now(),
          };
          await storage.setServicosData(nextData);
          setData(nextData);
          toast.info("Dados do plano preenchidos. Salvando...", 2000);

          setTimeout(() => {
            const submitBtn = document.querySelector(
              '.add_content_buttons input[type="submit"], input[type="submit"].button.green, .submit-row input[type="submit"]'
            ) as HTMLInputElement;
            if (submitBtn) {
              submitBtn.click();
            } else {
              toast.error("Botão de salvar não encontrado.");
            }
          }, 800);
        }
      }

      // Caso de finalização após recarregar a página
      else if (
        data.servicesQueue.length === 0 &&
        (!data.changePlan || data.planChanged)
      ) {
        toast.success(
          "🎉 Todos os SVAs lançados e plano alterado com sucesso!",
          8000
        );
        await storage.clearServicosData();
        setData(INITIAL_SERVICOS_DATA);
      }
    };

    runLoop();
  }, [screen, data]);

  // Função para iniciar o lote de automação
  const startAutomation = async (
    contractId: string,
    services: string[],
    changePlan = false,
    contractTemplate = "",
    internetPlan = "",
    internetServiceId = ""
  ) => {
    if (!contractId || Number.isNaN(Number(contractId))) {
      toast.error("Por favor, insira um ID de contrato válido.");
      return;
    }
    if (services.length === 0 && !changePlan) {
      toast.error(
        "Selecione pelo menos um serviço digital ou ative a alteração de plano."
      );
      return;
    }

    const firstService = services.length > 0 ? services[0] : null;
    const initialLogs = [
      `Iniciando lote de serviços para o Contrato: ${contractId}`,
    ];
    if (services.length > 0) {
      initialLogs.push(`Fila de serviços definida: ${services.join(", ")}`);
    }
    if (changePlan) {
      initialLogs.push(`Alteração de plano ativa após cadastro de SVAs.`);
      if (contractTemplate) initialLogs.push(`- Modelo: ${contractTemplate}`);
      if (internetPlan) initialLogs.push(`- Plano: ${internetPlan}`);
    }

    if (firstService) {
      initialLogs.push(
        `Iniciando cadastro do primeiro serviço: ${firstService}...`
      );
    } else if (changePlan) {
      initialLogs.push(
        `Nenhum SVA selecionado. Redirecionando direto para alteração de plano...`
      );
    }

    const servData: ServicosData = {
      contractId,
      internetServiceId,
      servicesQueue: services,
      activeService: firstService,
      status: "running",
      logs: initialLogs,
      isServiceFormSubmitted: false,
      timestamp: Date.now(),
      changePlan,
      contractTemplate,
      internetPlan,
      planChanged: false,
    };

    await storage.setServicosData(servData);
    setData(servData);
    toast.info("Automação iniciada! Redirecionando...");

    // Redireciona para o formulário correto
    setTimeout(() => {
      if (firstService) {
        window.location.href = `${DESTINO}/admin/clientecontrato/${contractId}/generico/add/`;
      } else {
        const targetId = internetServiceId || contractId;
        window.location.href = `${DESTINO}/admin/servicos/internet/${targetId}/`;
      }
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
