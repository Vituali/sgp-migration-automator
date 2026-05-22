import { useState, useEffect } from 'react';
import { storage } from '../../../lib/storage';
import { toast } from '../../../lib/toast';
import { sgp } from '../../../lib/sgp';
import { fillComodatoForm, saveComodatoForm, waitForElement, getDocument } from '../utils/comodatoDomHelpers';

export const useComodato = (screen: string, _setWorkMode: (mode: 'menu' | 'migration' | 'comodato') => void) => {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isAutomating, setIsAutomating] = useState(false);
  const [uiSettings, setUiSettings] = useState<any>(null);
  const [collectedData, setCollectedData] = useState<any>(null);
  const [lastActiveKey, setLastActiveKey] = useState('');

  // Auto-detecção inteligente de equipamento conforme o Serial e o DOM
  useEffect(() => {
    if (!collectedData) return;

    const serial = (collectedData.serial || "").toUpperCase();
    const activeKey = `${collectedData.contratoIdOrigem || ''}_${serial}`;

    if (activeKey !== lastActiveKey) {
      setLastActiveKey(activeKey);

      let detectedId: string | null = null;
      const docText = (document.body.innerText || "").toUpperCase();

      if (serial.startsWith("ALCL")) {
        // Diferenciação inteligente ALCL 5 vs ALCL 6
        const isWifi6 = docText.includes("WIFI 6") || docText.includes("WI-FI 6") || docText.includes("1425") || docText.includes("G-1425");
        detectedId = isWifi6 ? "alcl_6" : "alcl_5";
      } else if (serial.startsWith("NBEL")) {
        detectedId = "nbel";
      } else if (serial.startsWith("FHTT")) {
        // Diferenciação inteligente Fiberhome + TP-Link vs Fiberhome + Huawei
        if (docText.includes("TP-LINK") || docText.includes("TPLINK")) {
          detectedId = "fiberhome_tplink";
        } else if (docText.includes("HUAWEI") || docText.includes("WS7001")) {
          detectedId = "fiberhome_huawei";
        } else {
          detectedId = "fiberhome_tplink"; // Padrão homologado comum
        }
      }

      if (detectedId) {
        console.log(`[Comodato] Auto-detectado equipamento: ${detectedId} para o serial: ${serial}`);
        handleSelectOption(detectedId);
      }
    }
  }, [collectedData, lastActiveKey]);

  // Carregar dados iniciais e ouvir mudanças no Storage
  useEffect(() => {
    let isMounted = true;
    
    const loadData = async () => {
      const data = await storage.getMigrationData();
      if (data && isMounted) setCollectedData(data);
      
      const settings = await storage.getUiSettings();
      if (settings && isMounted) {
        setUiSettings(settings);
        if (settings.comodatoOption) {
          setSelectedOption(settings.comodatoOption);
        }
      }
    };

    loadData();

    const handleStorageChange = (changes: { [key: string]: chrome.storage.StorageChange }, areaName: string) => {
      if (areaName !== 'local' || !isMounted) return;

      if (changes['sgp_ui_settings']) {
        const nextUi = changes['sgp_ui_settings'].newValue as any;
        if (nextUi) {
          setUiSettings(nextUi);
          if (nextUi.comodatoOption) setSelectedOption(nextUi.comodatoOption);
        }
      }

      chrome.runtime.sendMessage({ type: 'GET_TAB_ID' }, (response) => {
        const tabKey = `sgp_migration_${response?.tabId}`;
        if (changes[tabKey] && changes[tabKey].newValue) {
          setCollectedData(changes[tabKey].newValue);
        }
      });
    };

    chrome.storage.onChanged.addListener(handleStorageChange);

    return () => {
      isMounted = false;
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, []);

  // Auto-coleta do nome do cliente se estivermos na página dele no .35
  useEffect(() => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem || !collectedData) return;

    // Se o nome está vazio, tenta ler do DOM atual da página
    if (!collectedData.nomeCliente) {
      const selectors = ['.box-title', 'h1.page-header', '#id_cliente_descr', '.nome_cliente b', '.breadcrumb'];
      for (const sel of selectors) {
        const el = document.querySelector(sel) as HTMLElement;
        if (el) {
          let val = el.innerText.trim();
          // Limpa ruídos comuns de breadcrumb ou títulos
          val = val.split('-').pop()?.trim() || val;
          val = val.split('/').pop()?.trim() || val;
          if (val && val.length > 3 && !val.toLowerCase().includes('inviabilizados') && !val.toLowerCase().includes('comodato') && !val.toLowerCase().includes('vendas')) {
            console.log(`[Comodato Auto-coleta] Nome encontrado no DOM: ${val}`);
            
            const updated = { ...collectedData, nomeCliente: val };
            storage.setMigrationData(updated).then(() => {
              setCollectedData(updated);
            });
            break;
          }
        }
      }
    }
  }, [collectedData]);

  // Monitor de Automação Full
  useEffect(() => {
    if (!uiSettings?.isFullyAutomatic || !uiSettings?.isEnabled || !uiSettings?.isMasterEnabled || isAutomating) return;

    const runAutomation = async () => {
      // SÓ EXECUTA NO .53
      if (!window.location.host.includes("53")) return;

      // 1. Se estiver na lista de clientes (resultado da busca)
      if (screen === 'unknown' && window.location.pathname.includes('/admin/cliente/list/')) {
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('cpf') || urlParams.get('documento')) {
          const links = Array.from(document.querySelectorAll('a[href*="/contratos/"]')) as HTMLAnchorElement[];
          if (links.length === 1) {
            console.log("[Comodato] Apenas um cliente encontrado. Entrando...");
            setIsAutomating(true);
            links[0].click();
          }
        }
      }

      // 2. Se estiver na aba de contratos do cliente
      if (screen === 'unknown' && (window.location.pathname.includes('/contratos/') || window.location.pathname.includes('/edit/'))) {
        const btnVendas = document.getElementById('vendasdo');
        if (btnVendas && !window.location.pathname.includes('/vendas/')) {
          console.log("[Comodato] Entrando na aba Comodato/Venda...");
          setIsAutomating(true);
          btnVendas.click();
        }
      }

      // 3. Se estiver na aba de vendas (/vendas/)
      if (window.location.pathname.includes('/vendas/')) {
        const btnCadastrar = document.querySelector('a.button.green.kitinstalacao_choice') as HTMLElement;
        if (btnCadastrar && !(window as any)._kit_choice_clicked) {
          console.log("[Comodato] Iniciando novo cadastro...");
          (window as any)._kit_choice_clicked = true;
          setIsAutomating(true);
          btnCadastrar.click();
        }
      }

      // 4. Se estiver na tela de ADD Comodato
      if (screen === 'comodato_add') {
        if ((window as any)._comodato_filled) return;
        (window as any)._comodato_filled = true;

        console.log("[Comodato] Tela de cadastro detectada. Monitorando carregamento das opções...");
        setIsAutomating(true);

        const startCheck = Date.now();
        const checkInterval = setInterval(() => {
          const doc = getDocument();
          const selectContrato = doc.getElementById('id_contrato') as HTMLSelectElement;
          const selectLocal = doc.getElementById('id_comodatoitens_set-0-local_estoque') as HTMLSelectElement;
          const selectProduto = doc.getElementById('id_comodatoitens_set-0-produto') as HTMLSelectElement;

          const isReady = selectContrato && selectLocal && selectProduto &&
            Array.from(selectContrato.options).some(o => o.value !== "") &&
            Array.from(selectLocal.options).some(o => o.value !== "") &&
            Array.from(selectProduto.options).some(o => o.value !== "");

          if (isReady) {
            clearInterval(checkInterval);
            console.log(`[Comodato] Formulário carregado e opções disponíveis em ${Date.now() - startCheck}ms. Preenchendo...`);
            handleFillComodato();
          } else if (Date.now() - startCheck > 10000) {
            // Timeout de segurança após 10 segundos
            clearInterval(checkInterval);
            console.warn("[Comodato] Timeout aguardando opções. Tentando preenchimento direto...");
            handleFillComodato();
          }
        }, 50);
      }
    };

    runAutomation();
  }, [screen, uiSettings, isAutomating]);

  const handleSelectOption = async (id: string) => {
    setSelectedOption(id);
    await storage.setUiSettings({ comodatoOption: id });
  };

  const handleStartComodato = async () => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem) {
      toast.error('Este botão deve ser usado no SGP .35');
      return;
    }

    toast.info('Coletando dados do cliente...');
    const collected = await sgp.collectServiceData();

    // Sincroniza com dados anteriores do storage (como searchContractId da busca rápida)
    const existingData = await storage.getMigrationData();
    if (existingData?.searchContractId) {
      if (!collected.contratoIdOrigem) {
        collected.contratoIdOrigem = existingData.searchContractId;
      }
    }
    
    // Se estivermos na aba vendas, o collected.contratoInfoOrigem pode estar incompleto, 
    // mas temos login e contratoIdOrigem básicos.
    if (!collected.contratoInfoOrigem && collected.loginOriginal) {
      collected.contratoInfoOrigem = {
        plano: "Vindo da Aba Vendas (.35)",
        login: collected.loginOriginal,
        valor: "---",
        id: collected.contratoIdOrigem || "---"
      };
    }

    // Se o nome não foi coletado ou veio sujo (ex: Inviabilizados), tenta pegar de elementos mais específicos
    if (!collected.nomeCliente || collected.nomeCliente.toLowerCase().includes('inviabilizados')) {
       const selectors = ['.box-title', 'h1.page-header', '#id_cliente_descr', '.nome_cliente b'];
       for (const sel of selectors) {
         const el = document.querySelector(sel) as HTMLElement;
         if (el) {
           let val = el.innerText.trim();
           val = val.split('-').pop()?.trim() || val;
           if (val && val.length > 3 && !val.toLowerCase().includes('inviabilizados')) {
             collected.nomeCliente = val;
             break;
           }
         }
       }
    }

    // Salva no storage, mas força status IDLE para o módulo de migração não ativar por engano
    const comodatoData = {
      ...(existingData || {}),
      ...collected,
      status: 'idle' as const, 
    };
    await storage.setMigrationData(comodatoData as any);

    if (!collected.documentoCliente && !collected.loginOriginal) {
      toast.error('Não foi possível identificar o documento ou login do cliente.');
      return;
    }

    // Lógica idêntica à migração: Prioriza Documento -> Login
    let search = "";
    const rawDoc = (collected.documentoCliente || "").trim();
    const rawLogin = (collected.loginOriginal || "").trim();

    // Regex rigoroso para CPF/CNPJ
    const cpfMatch = rawDoc.match(/(\d{3}[.\-\s]?\d{3}[.\-\s]?\d{3}[.\-\s]?\d{2})|(\d{2}[.\-\s]?\d{3}[.\-\s]?\d{3}[.\-\s]?\d{4}[.\-\s]?\d{2})/);
    
    if (cpfMatch) {
      search = cpfMatch[0].replace(/\D/g, "");
    } else if (rawDoc.length >= 11 && /^\d+$/.test(rawDoc)) {
      search = rawDoc;
    } else if (rawLogin) {
      search = rawLogin.split(/\s+/)[0].replace(/[:]/g, "").trim();
    }

    if (!search) {
      toast.error('Não foi possível identificar documento ou login para busca.');
      return;
    }

    const baseUrlDestino = "http://201.158.20.53:8000";

    // Se temos o ID do cliente da origem, calculamos diretamente o ID no destino (+119899)
    if (collected.clienteIdOrigem && !isNaN(Number(collected.clienteIdOrigem))) {
      const calculatedClientId = Number(collected.clienteIdOrigem) + 119899;
      toast.success(`Cliente localizado por ID (+119899): ${calculatedClientId}`);
      const urlDestino = `${baseUrlDestino}/admin/djadmin/?extra=estoque/comodato/add&cliente_id=${calculatedClientId}`;
      chrome.runtime.sendMessage({ type: "OPEN_TAB", url: urlDestino, active: true, data: comodatoData });
      return;
    }

    toast.info(`Buscando cliente "${search}" no .53...`);
    
    try {
      const clientIdDestino = await sgp.findClientViaAutocomplete(
        search, 
        baseUrlDestino, 
        collected.nomeCliente, 
        collected.documentoCliente
      );

      if (clientIdDestino) {
        toast.success('Cliente encontrado no .53!');
        const urlDestino = `${baseUrlDestino}/admin/djadmin/?extra=estoque/comodato/add&cliente_id=${clientIdDestino}`;
        chrome.runtime.sendMessage({ type: "OPEN_TAB", url: urlDestino, active: true, data: comodatoData });
      } else {
        toast.info('Abrindo busca direta no .53...');
        // Fallback: Busca por CPF/CNPJ no campo correto (cpf) para garantir que o SGP filtre
        const urlFallback = `${baseUrlDestino}/admin/cliente/list/?cpf=${search}&botao_consulta=Consultar`;
        chrome.runtime.sendMessage({ type: "OPEN_TAB", url: urlFallback, active: true, data: comodatoData });
      }
    } catch (err) {
      console.error("Erro na busca de comodato:", err);
      toast.error('Erro ao tentar buscar cliente no .53');
    }
  };

  const handleLancamentoSaida = async () => {
    const tabVendas = document.getElementById('vendasdo') as HTMLAnchorElement;
    if (!tabVendas) {
      toast.error('Aba "Comodato / Venda" não encontrada. Entre em um contrato.');
      return;
    }
    tabVendas.click();

    // Salvar que o botão 3 foi clicado no storage desta aba
    const current = await storage.getMigrationData();
    if (current) {
      const updated = { ...current, isSaidaClicked: true };
      await storage.setMigrationData(updated as any);
      setCollectedData(updated);
    }

    try {
      const lancarSaidaLink = await waitForElement('a[href*="/lancamento/estoque/"]', 5000) as HTMLAnchorElement;
      if (lancarSaidaLink && lancarSaidaLink.href) {
        toast.success('Redirecionando para Lançar Saída...');
        window.location.href = lancarSaidaLink.href;
      } else {
        toast.error('Link de Lançar Saída não encontrado.');
      }
    } catch (e) {
      toast.error('Nenhum comodato aguardando saída encontrado.');
    }
  };

  const handleFillComodato = () => {
    fillComodatoForm(selectedOption, collectedData, uiSettings);
  };

  const handleSaveComodato = () => {
    saveComodatoForm();
  };

  const handleFinishComodato = async () => {
    let queueId: string | null = null;
    if (collectedData?.searchContractId) {
      queueId = collectedData.searchContractId;
    } else if (collectedData?.contratoIdOrigem) {
      queueId = collectedData.contratoIdOrigem;
    }

    const tabId = await storage.getCurrentTabId();
    const globalQ = await storage.getGlobalQueue();

    if (!queueId && tabId && globalQ?.tabAssignments?.[tabId]) {
      queueId = globalQ.tabAssignments[tabId];
    }

    if (queueId && globalQ) {
      const newStatuses = { ...(globalQ.statuses || {}), [queueId]: 'concluido' };
      await storage.setGlobalQueue(
        globalQ.queue,
        globalQ.index,
        newStatuses,
        globalQ.tabAssignments,
        globalQ.contractToTaskMap
      );
      toast.success(`Fila atualizada: Contrato ${queueId} concluído!`);
    } else {
      toast.info('Comodato finalizado.');
    }

    // Limpar dados temporários desta aba no SGP para liberar
    await storage.clearMigrationData();

    toast.info('Fechando página em instantes...');
    setTimeout(() => {
      chrome.runtime.sendMessage({ type: 'CLOSE_TAB' });
    }, 1000);
  };

  return {
    selectedOption,
    isAutomating,
    uiSettings,
    collectedData,
    handleSelectOption,
    handleStartComodato,
    handleLancamentoSaida,
    handleFillComodato,
    handleSaveComodato,
    handleFinishComodato,
  };
};
