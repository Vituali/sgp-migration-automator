import React, { useState, useEffect } from 'react';
import { storage } from '../../lib/storage';
import { toast } from '../../lib/toast';
import { sgp } from '../../lib/sgp';

interface ComodatoModuleProps {
  setWorkMode: (mode: 'menu' | 'migration' | 'comodato') => void;
  screen: string;
}

export const ComodatoModule: React.FC<ComodatoModuleProps> = ({ setWorkMode, screen }) => {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);

  const [isAutomating, setIsAutomating] = useState(false);
  const [uiSettings, setUiSettings] = useState<any>(null);
  const [collectedData, setCollectedData] = useState<any>(null);

  useEffect(() => {
    storage.getMigrationData().then(data => {
      if (data) setCollectedData(data);
    });
    
    storage.getUiSettings().then(settings => {
      setUiSettings(settings);
      if (settings.comodatoOption) {
        setSelectedOption(settings.comodatoOption);
      }
    });
  }, []);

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
        if (btnCadastrar) {
          console.log("[Comodato] Iniciando novo cadastro...");
          setIsAutomating(true);
          btnCadastrar.click();
        }
      }

      // 4. Se estiver na tela de ADD Comodato
      if (screen === 'comodato_add') {
        if ((window as any)._comodato_filled) return;
        (window as any)._comodato_filled = true;

        console.log("[Comodato] Tela de cadastro detectada. Aguardando carregamento dos scripts...");
        setIsAutomating(true);
        
        // Aguarda 1.5s para garantir que Select2 e outros scripts do Django carreguem
        setTimeout(() => {
          handleFillComodato();
        }, 1500);
      }
    };

    runAutomation();
  }, [screen, uiSettings, isAutomating]);

  const handleSelectOption = async (id: string) => {
    setSelectedOption(id);
    await storage.setUiSettings({ comodatoOption: id });
  };

  const waitForElement = (selector: string, timeout = 5000): Promise<HTMLElement> => {
    return new Promise((resolve, reject) => {
      const el = document.querySelector(selector) as HTMLElement;
      if (el) return resolve(el);

      const start = Date.now();
      const interval = setInterval(() => {
        const found = document.querySelector(selector) as HTMLElement;
        if (found) {
          clearInterval(interval);
          resolve(found);
        } else if (Date.now() - start > timeout) {
          clearInterval(interval);
          reject(new Error(`Timeout`));
        }
      }, 250);
    });
  };

  const handleStartComodato = async () => {
    const isOrigem = window.location.host.includes("35");
    if (!isOrigem) {
      toast.error('Este botão deve ser usado no SGP .35');
      return;
    }

    toast.info('Coletando dados do cliente...');
    const collected = await sgp.collectServiceData();
    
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
        chrome.runtime.sendMessage({ type: "OPEN_TAB", url: urlDestino, active: true });
      } else {
        toast.info('Abrindo busca direta no .53...');
        // Fallback: Busca por CPF/CNPJ no campo correto (cpf) para garantir que o SGP filtre
        const urlFallback = `${baseUrlDestino}/admin/cliente/list/?cpf=${search}&botao_consulta=Consultar`;
        chrome.runtime.sendMessage({ type: "OPEN_TAB", url: urlFallback, active: true });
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

  const getDocument = (): Document => {
    // O SGP costuma usar iframes na tela djadmin
    const iframe = document.querySelector('iframe') as HTMLIFrameElement;
    if (iframe && iframe.contentDocument) {
      return iframe.contentDocument;
    }
    return document;
  };

  const handleFillComodato = () => {
    // Abordagem puramente DOM para evitar bloqueios de CSP (Content Security Policy)
    // e isolamento de mundos do Chrome Extension. Em vez de injetar script,
    // atualizamos o <select> nativo e forçamos a atualização visual do Select2 manualmente.

    const setSelect2Value = (selectId: string, searchText: string) => {
      const doc = getDocument();
      const select = doc.getElementById(selectId) as HTMLSelectElement;
      if (!select) return false;

      const options = Array.from(select.options);
      const targetOption = options.find(o => o.text.toUpperCase().includes(searchText.toUpperCase()));
      
      if (targetOption) {
        select.value = targetOption.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));

        const container = doc.getElementById(`select2-${selectId}-container`);
        if (container) {
          container.textContent = targetOption.text;
          container.title = targetOption.text;
        }
        return true;
      }
      return false;
    };

    let hasErrors = false;
    const doc = getDocument();

    const fillItem = (index: number, produtoText: string) => {
      let ok = true;
      if (!setSelect2Value(`id_comodatoitens_set-${index}-local_estoque`, 'ESCRITORIO')) {
        toast.error(`Local de estoque "ESCRITORIO" não encontrado para o item ${index + 1}.`);
        ok = false;
      }
      if (!setSelect2Value(`id_comodatoitens_set-${index}-produto`, produtoText)) {
        toast.error(`Produto "${produtoText}" não encontrado para o item ${index + 1}.`);
        ok = false;
      }
      const qtd = doc.getElementById(`id_comodatoitens_set-${index}-quantidade`) as HTMLInputElement;
      if (qtd) {
        qtd.value = '1';
        qtd.dispatchEvent(new Event('input', { bubbles: true }));
        qtd.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        ok = false;
      }
      if (!ok) hasErrors = true;
      return ok;
    };

    if (selectedOption === 'alcl_5') {
      fillItem(0, 'ONU NOKIA ORIG.');
    } else if (selectedOption === 'alcl_6') {
      fillItem(0, 'NOKIA WI-FI 6');
    } else if (selectedOption === 'nbel') {
      fillItem(0, 'NOKIA IMP');
    } else if (selectedOption === 'fiberhome_roteador') {
      fillItem(0, 'ONU FIBERHOME');
    } else if (selectedOption === 'fiberhome_tplink' || selectedOption === 'fiberhome_huawei') {
      fillItem(0, 'ONU FIBERHOME');
      
      const addRowBtn = doc.querySelector('.add-row a') as HTMLAnchorElement;
      if (addRowBtn) {
        addRowBtn.click();
        
        setTimeout(() => {
          const produtoSecundario = selectedOption === 'fiberhome_tplink'
            ? 'ROTEADOR PREMIUM TP-LINK'
            : 'ROTEADOR HUAWEI WIFI WS7001';
          
          fillItem(1, produtoSecundario);
          if (!hasErrors) toast.success('Múltiplos campos preenchidos! Escolha o contrato e Salve.');
        }, 300); // Dá um tempo para o script do Django clonar a linha
        return; // Retorna para não mostrar o toast success final
      } else {
        toast.error('Botão "Adicionar outro(a) Produto" não encontrado.');
      }
    }

    // --- LÓGICA DE FINALIZAÇÃO (PÓS-PREENCHIMENTO) ---
    if (!hasErrors) {
      toast.success('Campos preenchidos! Escolha o contrato e clique em Salvar.');
      
      // Se for Full Auto, tenta selecionar o contrato e salvar sozinho
      if (uiSettings?.isFullyAutomatic) {
        // Delay maior para garantir que todas as linhas (se houver mais de uma) foram processadas
        setTimeout(() => {
          const contratoSelect = doc.getElementById('id_contrato') as HTMLSelectElement;
          if (contratoSelect) {
            const opts = Array.from(contratoSelect.options).filter(o => o.value !== "");
            
            if (opts.length === 1) {
              console.log("[Comodato] Apenas 1 contrato encontrado. Selecionando e Salvando...");
              contratoSelect.value = opts[0].value;
              contratoSelect.dispatchEvent(new Event('change', { bubbles: true }));

              // Sincroniza visual do Select2 se existir
              const container = doc.getElementById('select2-id_contrato-container');
              if (container) {
                container.textContent = opts[0].text;
                container.title = opts[0].text;
              }

              setTimeout(() => {
                handleSaveComodato();
              }, 1000);
            } else if (opts.length > 1) {
              toast.info('Selecione o contrato manualmente (múltiplos encontrados).');
            }
          }
        }, 1000);
      }
    }
  };

  const handleSaveComodato = () => {
    const doc = getDocument();
    const btnSalvar = doc.querySelector('.submit-row input[name="_save"]') as HTMLInputElement;
    if (btnSalvar) {
      btnSalvar.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
      toast.success('Salvando...');
    } else {
      toast.error('Botão de Salvar não encontrado.');
    }
  };

  const options = [
    { id: 'alcl_5', label: 'ALCL 5' },
    { id: 'alcl_6', label: 'ALCL 6' },
    { id: 'nbel', label: 'NBEL' },
    { id: 'fiberhome_roteador', label: 'FIBERHOME + Roteador Próprio do Cliente' },
    { id: 'fiberhome_tplink', label: 'FIBERHOME + TP-Link' },
    { id: 'fiberhome_huawei', label: 'FIBERHOME + Huawei' },
  ];

  return (
    <div className="sgp-comodato animate-fade" style={{ padding: '12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, padding: '0 4px' }}>
        <h3 style={{ margin: 0, color: 'var(--sgp-accent)', fontSize: '1rem' }}>📦 COMODATO</h3>
        <button
          className="sgp-btn sgp-btn-secondary"
          style={{ padding: '6px 12px', fontSize: '0.75rem', width: 'auto', background: 'rgba(255,255,255,0.1)' }}
          onClick={async () => {
            setWorkMode('menu');
            await storage.setUiSettings({ currentMode: 'menu' });
          }}
        >
          ⬅ Menu
        </button>
      </div>

      <div className="sgp-card" style={{ padding: '16px 12px', border: '1px solid rgba(255,255,255,0.1)' }}>
        <h4 style={{ margin: '0 0 12px 0', fontSize: '0.85rem', color: 'var(--sgp-text-muted)' }}>1. Selecione o Tipo de Equipamento</h4>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {options.map(opt => (
            <button
              key={opt.id}
              className={`sgp-btn ${selectedOption === opt.id ? 'sgp-btn-primary' : 'sgp-btn-secondary'}`}
              style={{ 
                textAlign: 'left', 
                padding: '10px 12px', 
                fontSize: '0.85rem',
                border: selectedOption === opt.id ? '1px solid var(--sgp-accent)' : '1px solid rgba(255,255,255,0.1)',
                background: selectedOption === opt.id ? 'rgba(137, 180, 250, 0.15)' : 'rgba(255,255,255,0.05)'
              }}
              onClick={() => handleSelectOption(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div style={{ marginTop: '24px' }}>
          <h4 style={{ margin: '0 0 12px 0', fontSize: '0.85rem', color: 'var(--sgp-text-muted)' }}>2. Processo de Cadastro</h4>
          
          {/* Botão para QUEM ESTÁ NO .35 (Origem) */}
          {window.location.host.includes("35") && (
            <button 
              className={`sgp-btn ${selectedOption ? 'sgp-btn-success' : 'sgp-btn-secondary'}`}
              disabled={!selectedOption}
              onClick={handleStartComodato}
              style={{ 
                width: '100%', 
                padding: '12px', 
                fontSize: '0.95rem', 
                fontWeight: 'bold',
                opacity: selectedOption ? 1 : 0.5
              }}
            >
              {selectedOption ? '🚀 Abrir Cadastro no .53' : 'Selecione um equipamento primeiro'}
            </button>
          )}

          {/* Botões para QUEM ESTÁ NO .53 (Destino) */}
          {window.location.host.includes("53") && (
            <>
              {/* Caso 1: Está na lista de clientes (resultado da busca) */}
              {window.location.pathname.includes("/admin/cliente/list/") && (
                <button 
                  className="sgp-btn sgp-btn-success"
                  onClick={() => {
                    const firstClient = document.querySelector('a[href*="/contratos/"]') as HTMLAnchorElement;
                    if (firstClient) firstClient.click();
                    else toast.error('Nenhum cliente encontrado na lista.');
                  }}
                  style={{ width: '100%', padding: '12px', fontWeight: 'bold' }}
                >
                  🚀 Entrar no Cliente Encontrado
                </button>
              )}

              {/* Caso 2: Está na tela do cliente (/edit/ ou /contratos/) mas não na aba de vendas */}
              {(window.location.pathname.includes("/edit/") || window.location.pathname.includes("/contratos/")) && !window.location.pathname.includes("/vendas/") && (
                <button 
                  className="sgp-btn sgp-btn-success"
                  onClick={async () => {
                    const btnVendas = document.getElementById('vendasdo');
                    if (btnVendas) btnVendas.click();
                    else toast.error('Aba Comodato/Venda não encontrada.');
                  }}
                  style={{ width: '100%', padding: '12px', fontWeight: 'bold' }}
                >
                  🚀 Abrir Aba Comodato/Venda
                </button>
              )}

              {/* Caso 3: Já está na aba de vendas (/vendas/) e precisa abrir o cadastro novo */}
              {window.location.pathname.includes("/vendas/") && (
                <button 
                  className="sgp-btn sgp-btn-success"
                  onClick={async () => {
                    const btnCadastrar = await waitForElement('a.button.green.kitinstalacao_choice', 3000);
                    if (btnCadastrar) {
                      const onclickAttr = btnCadastrar.getAttribute('onclick');
                      const match = onclickAttr?.match(/cliente_id=(\d+)/);
                      if (match && match[1]) {
                        window.location.href = `http://201.158.20.53:8000/admin/djadmin/?extra=estoque/comodato/add&cliente_id=${match[1]}`;
                      } else {
                        btnCadastrar.click();
                      }
                    } else {
                      toast.error('Botão de Novo Cadastro não encontrado.');
                    }
                  }}
                  style={{ width: '100%', padding: '12px', fontWeight: 'bold' }}
                >
                  🚀 Iniciar Novo Cadastro
                </button>
              )}
            </>
          )}
        </div>

        {/* --- TRADUTOR DE CONTRATO (COMPARAÇÃO .35 vs .53) --- */}
        {window.location.host.includes("53") && window.location.pathname.includes("/admin/cliente/list/") && collectedData?.contratoInfoOrigem && (
          <div style={{ marginTop: '24px', padding: '12px', background: 'rgba(137, 180, 250, 0.1)', borderRadius: '8px', border: '1px solid rgba(137, 180, 250, 0.3)' }}>
            <h4 style={{ margin: '0 0 10px 0', fontSize: '0.85rem', color: 'var(--sgp-accent)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              🔍 Tradutor de Contrato (.35)
            </h4>
            <div style={{ fontSize: '0.8rem', color: 'var(--sgp-text-muted)', lineHeight: '1.4' }}>
              <div style={{ marginBottom: '4px' }}>
                <b style={{ color: '#fff' }}>Plano:</b> {collectedData.contratoInfoOrigem.plano}
              </div>
              <div style={{ marginBottom: '4px' }}>
                <b style={{ color: '#fff' }}>Login:</b> <span style={{ color: 'var(--sgp-accent)' }}>{collectedData.contratoInfoOrigem.login}</span>
              </div>
              <div>
                <b style={{ color: '#fff' }}>Valor:</b> R$ {collectedData.contratoInfoOrigem.valor}
              </div>
            </div>
            <div style={{ marginTop: '10px', fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)', fontStyle: 'italic', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '8px' }}>
              Dica: Compare o <b>Login</b> acima com o que aparece na lista ao lado para entrar no contrato correto.
            </div>
          </div>
        )}

        {(window.location.pathname.includes("/contratos/") || window.location.pathname.includes("/vendas/")) && (
          <div style={{ marginTop: '24px' }}>
            <h4 style={{ margin: '0 0 12px 0', fontSize: '0.85rem', color: 'var(--sgp-text-muted)' }}>3. Finalizar (Após Salvar)</h4>
            <button 
              className="sgp-btn sgp-btn-primary"
              onClick={handleLancamentoSaida}
              style={{ 
                width: '100%', 
                padding: '12px', 
                fontSize: '0.95rem', 
                fontWeight: 'bold'
              }}
            >
              📤 Ir para Lançar Saída
            </button>
          </div>
        )}
      </div>

      {screen === 'comodato_add' && (
        <div className="sgp-card animate-fade" style={{ padding: '16px 12px', border: '1px solid var(--sgp-success)', marginTop: 16 }}>
          <h4 style={{ margin: '0 0 12px 0', fontSize: '0.9rem', color: 'var(--sgp-success)' }}>⚡ AÇÃO DISPONÍVEL</h4>
          <p style={{ fontSize: '0.8rem', opacity: 0.8, marginBottom: 12 }}>
            Preencher formulário para <b>{options.find(o => o.id === selectedOption)?.label || 'Equipamento'}</b>
          </p>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button 
              className="sgp-btn sgp-btn-success"
              onClick={handleFillComodato}
              style={{ flex: 1, padding: '12px', fontSize: '0.95rem', fontWeight: 'bold' }}
            >
              🚀 Preencher
            </button>
            <button 
              className="sgp-btn sgp-btn-primary"
              onClick={handleSaveComodato}
              style={{ flex: 1, padding: '12px', fontSize: '0.95rem', fontWeight: 'bold' }}
            >
              💾 Salvar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ComodatoModule;
