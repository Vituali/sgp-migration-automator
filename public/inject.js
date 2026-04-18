window.confirm = () => true;
console.log('[SGP Extension] window.confirm overridden in MAIN world.');

window.addEventListener('SGP_SELECT2_SET_VALUE', (e) => {
  const { selector, value } = e.detail;
  const $ = window.jQuery || window.$;
  if ($) {
    const $el = $(selector);
    let finalValue = value;
    
    // Evita erro de parsing no Chrome ao definir "auto" em campos type="number"
    if ($el.attr('type') === 'number') {
      if (value && (value.toLowerCase() === 'auto' || isNaN(Number(value)))) {
        finalValue = "0";
      }
    }
    
    try {
      $el.val(finalValue).trigger('change');
    } catch (err) {
      console.warn('[SGP Extension] Erro ao definir valor via jQuery:', selector, err);
    }
  }
});

window.addEventListener('SGP_SELECT2_SET_BY_TEXT', (e) => {
  const { selector, text } = e.detail;
  const $ = window.jQuery || window.$;
  if ($) {
    const $el = $(selector);
    const upperTarget = text.toUpperCase().trim();
    let foundValue = null;

    // 1. TENTATIVA 1: Correspondência EXATA (Mais segura)
    $el.find('option').each(function() {
      const optionText = $(this).text().toUpperCase().trim();
      if (optionText === upperTarget) {
        foundValue = $(this).val();
        return false; // Break
      }
    });

    // 2. TENTATIVA 2: Correspondência PARCIAL (Fallback)
    if (!foundValue) {
      $el.find('option').each(function() {
        const optionText = $(this).text().toUpperCase().trim();
        if (optionText.includes(upperTarget)) {
          foundValue = $(this).val();
          return false; // Break
        }
      });
    }

    if (foundValue) {
      $el.val(foundValue).trigger('change');
    }
  }
});

window.addEventListener('SGP_CLICK_ELEMENT', (e) => {
  const { selector } = e.detail;
  const $ = window.jQuery || window.$;
  
  const attemptClick = (el) => {
    if (!el) return false;
    try {
       // Se for um link com target blank, força carregar na mesma aba
       if (el.tagName === 'A' && el.target === '_blank') {
         el.target = '_self';
       }

       // 1. Simula eventos de mouse (Muitos SGPs usam isso)
       el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
       
       // 2. Tenta clique via jQuery (aciona eventos do SGP)
       if ($) {
         $(el).trigger('click');
       }
       
       // 3. Tenta clique nativo
       el.click();
       
       el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
       return true;
    } catch (err) {
      console.error("[SGP Inject] Erro ao clicar:", err);
      return false;
    }
  };

  if (selector) {
    const el = document.querySelector(selector);
    if (el) {
       console.log("[SGP Inject] Executando clique forçado em:", selector);
       attemptClick(el);
    }
  }
});
