import React, { useState, useEffect } from 'react';
import { storage } from '../../lib/storage';
import { toast } from '../../lib/toast';

interface ComodatoModuleProps {
  setWorkMode: (mode: 'menu' | 'migration' | 'comodato') => void;
  screen: string;
}

export const ComodatoModule: React.FC<ComodatoModuleProps> = ({ setWorkMode, screen }) => {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);

  useEffect(() => {
    storage.getUiSettings().then(settings => {
      if (settings.comodatoOption) {
        setSelectedOption(settings.comodatoOption);
      }
    });
  }, []);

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
    const tabVendas = document.getElementById('vendasdo') as HTMLAnchorElement;
    if (tabVendas) {
      tabVendas.click();
    } else {
      toast.error('Aba "Comodato / Venda" não encontrada na página.');
      return;
    }

    try {
      const btnCadastrar = await waitForElement('a.button.green.kitinstalacao_choice', 5000);
      
      // Em vez de clicar, vamos extrair o cliente_id e ir direto para a página de adição de comodato
      const onclickAttr = btnCadastrar.getAttribute('onclick');
      const match = onclickAttr?.match(/cliente_id=(\d+)/);
      
      if (match && match[1]) {
        toast.success('Redirecionando para a página de Comodato...');
        window.location.href = `http://201.158.20.53:8000/admin/djadmin/?extra=estoque/comodato/add&cliente_id=${match[1]}`;
      } else {
        toast.error('Não foi possível extrair o ID do cliente.');
      }
    } catch (e) {
      toast.error('O carregamento demorou muito. Verifique a tela.');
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

    if (!hasErrors) {
      toast.success('Campos preenchidos! Escolha o contrato (se necessário) e clique em Salvar.');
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
          <h4 style={{ margin: '0 0 12px 0', fontSize: '0.85rem', color: 'var(--sgp-text-muted)' }}>2. Iniciar Processo</h4>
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
            {selectedOption ? '🚀 Acessar Tela de Cadastro' : 'Selecione um equipamento primeiro'}
          </button>
        </div>

        {screen !== 'comodato_add' && (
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
