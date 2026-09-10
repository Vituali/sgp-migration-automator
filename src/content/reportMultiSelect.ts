/**
 * Utilitário para seleção múltipla em relatórios SGP com:
 * - Estrutura Categoria -> Subcategoria (Templates) -> Organizado por Vencimento
 * - Seleção de múltiplos templates por vez
 * - Sem templates base fixos (totalmente personalizável)
 * - Persistência completa no LocalStorage (F5 não perde nada)
 * - Relatório consolidado e agrupado por Categoria, Subcategoria e Dia de Vencimento
 * - Cópia com 1 clique para o Excel
 */

interface CustomTemplate {
  id: string;
  category: string; // Ex: "Residencial", "Comercial"
  subCategory: string; // Ex: "600 Megas", "920 Megas", "300 12 Meses"
  planIds: string[]; // IDs dos planos vinculados
}

interface ParsedClientRow {
  html: string;
  vencKey: number; // Chave numérica para ordenação (ex: dia 5, 10, 15 ou timestamp)
  vencLabel: string; // Texto legível (ex: "Dia 05", "Dia 10", "15/09")
}

const STORAGE_KEY_TEMPLATES = "sgp_report_user_templates_v2";
const STORAGE_KEY_SELECTED_TPLS = "sgp_report_selected_template_ids_v2";
const STORAGE_KEY_CUSTOM_SELECTIONS = "sgp_report_manual_selected_plans_v2";

export function initReportMultiSelect(): void {
  // Só roda em rotas de relatório do SGP
  if (!window.location.pathname.includes("/admin/financeiro/relatorios/")) {
    return;
  }

  const selectPlano = document.querySelector<HTMLSelectElement>('#id_plano, select[name="plano"]');
  if (!selectPlano) return;

  // Evita duplicar na tela
  if (document.getElementById("sgp-multi-plano-box")) return;

  // Esconde o Select2 original
  const select2Container = selectPlano.parentElement?.querySelector(".select2-container") as HTMLElement | null;
  if (select2Container) {
    select2Container.style.display = "none";
  }
  selectPlano.style.display = "none";

  // Injeta regras de CSS para neutralizar Bootstrap/AdminLTE do SGP
  const styleEl = document.createElement("style");
  styleEl.textContent = `
    #sgp-multi-plano-box, #sgp-multi-plano-box * {
      box-sizing: border-box !important;
    }
    #sgp-multi-plano-box div, 
    #sgp-multi-plano-box span, 
    #sgp-multi-plano-box label {
      float: none !important;
      text-align: left !important;
      font-weight: normal !important;
      max-width: none !important;
      min-width: 0 !important;
      line-height: 1.4 !important;
    }
  `;
  document.head.appendChild(styleEl);

  // Extrai planos originais do SGP
  const planosOriginal = Array.from(selectPlano.options)
    .filter((opt) => opt.value && opt.value !== "")
    .map((opt) => ({
      id: opt.value,
      nome: opt.text.trim(),
      selected: false,
    }));

  // Carrega templates do usuário (começa vazio ou com o que o usuário criou)
  let templates: CustomTemplate[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TEMPLATES);
    if (raw) {
      templates = JSON.parse(raw);
    }
  } catch (_e) {}

  // Carrega templates selecionados
  let selectedTemplateIds = new Set<string>();
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SELECTED_TPLS);
    if (raw) {
      selectedTemplateIds = new Set(JSON.parse(raw));
    }
  } catch (_e) {}

  // Carrega seleções manuais avulsas
  let manualSelectedIds = new Set<string>();
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CUSTOM_SELECTIONS);
    if (raw) {
      manualSelectedIds = new Set(JSON.parse(raw));
    }
  } catch (_e) {}

  // Atualiza estados dos planos combinando templates marcados + manuais
  const syncSelectedPlans = () => {
    const activeIds = new Set<string>(manualSelectedIds);
    for (const tpl of templates) {
      if (selectedTemplateIds.has(tpl.id)) {
        for (const pid of tpl.planIds) {
          activeIds.add(pid);
        }
      }
    }

    for (const p of planosOriginal) {
      p.selected = activeIds.has(p.id);
    }

    try {
      localStorage.setItem(STORAGE_KEY_SELECTED_TPLS, JSON.stringify(Array.from(selectedTemplateIds)));
      localStorage.setItem(STORAGE_KEY_CUSTOM_SELECTIONS, JSON.stringify(Array.from(manualSelectedIds)));
    } catch (_e) {}
  };

  syncSelectedPlans();

  // Container principal Dark Mode
  const controlBox = document.createElement("div");
  controlBox.id = "sgp-multi-plano-box";
  controlBox.style.cssText = `
    margin: 10px 0 18px 0 !important;
    max-width: 780px !important;
    width: 100% !important;
    box-sizing: border-box !important;
    padding: 16px !important;
    background: #1e293b !important;
    border: 1px solid #334155 !important;
    border-radius: 8px !important;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.4) !important;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    color: #f8fafc !important;
    clear: both !important;
    float: none !important;
  `;

  // Cabeçalho
  const header = document.createElement("div");
  header.style.cssText = `
    display: flex !important;
    justify-content: space-between !important;
    align-items: center !important;
    margin-bottom: 14px !important;
    border-bottom: 1px solid #334155 !important;
    padding-bottom: 10px !important;
    width: 100% !important;
  `;
  header.innerHTML = `
    <div style="display: flex; align-items: center; gap: 8px;">
      <span style="font-size: 18px;">📑</span>
      <div>
        <strong style="font-size: 14px; font-weight: 700 !important; color: #f1f5f9; display: block;">Central de Relatórios por Categoria & Vencimento</strong>
        <small style="color: #94a3b8; font-size: 11px;">Múltiplos templates • Organização automática por Dia de Vencimento</small>
      </div>
    </div>
    <span id="sgp-selected-badge" style="background: #334155; color: #94a3b8; font-size: 12px; font-weight: 600 !important; padding: 3px 10px; border-radius: 12px;">
      0 selecionados
    </span>
  `;
  controlBox.appendChild(header);

  // SEÇÃO: GERENCIADOR DE TEMPLATES (CATEGORIA > SUBCATEGORIA)
  const templateSection = document.createElement("div");
  templateSection.style.cssText = `
    background: #0f172a !important;
    border: 1px solid #334155 !important;
    border-radius: 6px !important;
    padding: 12px !important;
    margin-bottom: 14px !important;
    width: 100% !important;
  `;

  const templateHeader = document.createElement("div");
  templateHeader.style.cssText = "display: flex !important; justify-content: space-between !important; align-items: center !important; margin-bottom: 8px !important;";
  templateHeader.innerHTML = `
    <span style="font-size: 12px; font-weight: 700; color: #38bdf8; text-transform: uppercase; letter-spacing: 0.5px;">
      ⚡ Templates de Puxada (Selecione quantos desejar):
    </span>
  `;

  const btnOpenCreateModal = document.createElement("button");
  btnOpenCreateModal.type = "button";
  btnOpenCreateModal.innerText = "➕ Criar Novo Template";
  btnOpenCreateModal.style.cssText = `
    background: #2563eb !important;
    color: #ffffff !important;
    border: none !important;
    border-radius: 5px !important;
    padding: 5px 12px !important;
    font-size: 11px !important;
    font-weight: 600 !important;
    cursor: pointer !important;
    transition: background 0.15s !important;
  `;
  btnOpenCreateModal.onmouseover = () => (btnOpenCreateModal.style.background = "#1d4ed8");
  btnOpenCreateModal.onmouseout = () => (btnOpenCreateModal.style.background = "#2563eb");
  templateHeader.appendChild(btnOpenCreateModal);
  templateSection.appendChild(templateHeader);

  const templateTreeContainer = document.createElement("div");
  templateTreeContainer.id = "sgp-templates-tree";
  templateTreeContainer.style.cssText = "display: flex !important; flex-direction: column !important; gap: 8px !important;";
  templateSection.appendChild(templateTreeContainer);
  controlBox.appendChild(templateSection);

  // RENDERIZA A ÁRVORE DE TEMPLATES AGRUPADOS POR CATEGORIA
  const renderTemplateTree = () => {
    templateTreeContainer.innerHTML = "";

    if (templates.length === 0) {
      templateTreeContainer.innerHTML = `
        <div style="padding: 14px; text-align: center; color: #94a3b8; font-size: 12px; border: 1px dashed #334155; border-radius: 6px;">
          Nenhum template criado ainda. Clique em "<strong>➕ Criar Novo Template</strong>" acima para criar seus grupos (ex: Categoria: <i>Residencial</i>, Subcategoria: <i>600 Megas</i>).
        </div>
      `;
      return;
    }

    // Agrupa por Categoria
    const grupos = new Map<string, CustomTemplate[]>();
    for (const tpl of templates) {
      const cat = tpl.category || "Geral";
      if (!grupos.has(cat)) grupos.set(cat, []);
      grupos.get(cat)?.push(tpl);
    }

    for (const [catName, tpls] of grupos.entries()) {
      const catBox = document.createElement("div");
      catBox.style.cssText = `
        background: #1e293b !important;
        border: 1px solid #334155 !important;
        border-radius: 6px !important;
        padding: 8px 10px !important;
      `;

      const catHeader = document.createElement("div");
      catHeader.style.cssText = "display: flex !important; justify-content: space-between !important; align-items: center !important; margin-bottom: 6px !important;";
      catHeader.innerHTML = `
        <span style="font-size: 12px; font-weight: 700; color: #f1f5f9;">📂 ${catName}</span>
      `;
      catBox.appendChild(catHeader);

      const tplsRow = document.createElement("div");
      tplsRow.style.cssText = "display: flex !important; flex-wrap: wrap !important; gap: 6px !important;";

      for (const tpl of tpls) {
        const isChecked = selectedTemplateIds.has(tpl.id);
        const pill = document.createElement("label");
        pill.style.cssText = `
          display: inline-flex !important;
          flex-direction: row !important;
          align-items: center !important;
          gap: 6px !important;
          background: ${isChecked ? "#1e3a8a" : "#0f172a"} !important;
          color: ${isChecked ? "#38bdf8" : "#cbd5e1"} !important;
          border: 1px solid ${isChecked ? "#3b82f6" : "#334155"} !important;
          border-radius: 6px !important;
          padding: 4px 8px !important;
          font-size: 12px !important;
          cursor: pointer !important;
          transition: all 0.15s !important;
        `;

        const chk = document.createElement("input");
        chk.type = "checkbox";
        chk.checked = isChecked;
        chk.style.cssText = "width: 14px !important; height: 14px !important; accent-color: #3b82f6 !important; cursor: pointer !important;";

        chk.onchange = () => {
          if (chk.checked) {
            selectedTemplateIds.add(tpl.id);
          } else {
            selectedTemplateIds.delete(tpl.id);
          }
          syncSelectedPlans();
          renderTemplateTree();
          renderList(searchInput.value);
          updateBadgeAndTags();
        };

        const titleSpan = document.createElement("span");
        titleSpan.innerHTML = `<strong>${tpl.subCategory}</strong> <small style="opacity: 0.75; font-size: 10px;">(${tpl.planIds.length} planos)</small>`;

        const delBtn = document.createElement("span");
        delBtn.innerHTML = "&times;";
        delBtn.title = "Excluir template";
        delBtn.style.cssText = "margin-left: 4px; font-weight: bold; color: #f87171; cursor: pointer;";
        delBtn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (confirm(`Deseja excluir o template "${tpl.category} - ${tpl.subCategory}"?`)) {
            templates = templates.filter((t) => t.id !== tpl.id);
            selectedTemplateIds.delete(tpl.id);
            try {
              localStorage.setItem(STORAGE_KEY_TEMPLATES, JSON.stringify(templates));
            } catch (_err) {}
            syncSelectedPlans();
            renderTemplateTree();
            renderList(searchInput.value);
            updateBadgeAndTags();
          }
        };

        pill.appendChild(chk);
        pill.appendChild(titleSpan);
        pill.appendChild(delBtn);
        tplsRow.appendChild(pill);
      }

      catBox.appendChild(tplsRow);
      templateTreeContainer.appendChild(catBox);
    }
  };

  // BARRA DE PESQUISA + LISTA DE PLANOS
  const searchRow = document.createElement("div");
  searchRow.style.cssText = "display: flex !important; gap: 8px !important; margin-bottom: 10px !important; width: 100% !important;";

  const searchInput = document.createElement("input");
  searchInput.type = "text";
  searchInput.placeholder = "🔍 Filtrar lista de planos (ex: 600, 920, FIDELIDADE, COMBO)...";
  searchInput.style.cssText = `
    flex: 1 1 auto !important;
    width: 100% !important;
    padding: 8px 12px !important;
    background: #0f172a !important;
    color: #ffffff !important;
    border: 1px solid #475569 !important;
    border-radius: 6px !important;
    font-size: 13px !important;
    outline: none !important;
    transition: border-color 0.2s !important;
  `;
  searchInput.onfocus = () => (searchInput.style.borderColor = "#3b82f6");
  searchInput.onblur = () => (searchInput.style.borderColor = "#475569");

  const btnSelectFiltered = document.createElement("button");
  btnSelectFiltered.type = "button";
  btnSelectFiltered.innerText = "✔ Marcar Filtrados";
  btnSelectFiltered.title = "Marca todos os planos que aparecem na busca";
  btnSelectFiltered.style.cssText = `
    background: #334155 !important;
    color: #38bdf8 !important;
    border: 1px solid #475569 !important;
    border-radius: 6px !important;
    padding: 0 14px !important;
    font-size: 12px !important;
    font-weight: 600 !important;
    cursor: pointer !important;
    white-space: nowrap !important;
    transition: background 0.15s !important;
  `;
  btnSelectFiltered.onmouseover = () => (btnSelectFiltered.style.background = "#475569");
  btnSelectFiltered.onmouseout = () => (btnSelectFiltered.style.background = "#334155");

  const btnClearAll = document.createElement("button");
  btnClearAll.type = "button";
  btnClearAll.innerText = "✖ Desmarcar Todos";
  btnClearAll.title = "Desmarca todos os planos e templates";
  btnClearAll.style.cssText = `
    background: #0f172a !important;
    color: #94a3b8 !important;
    border: 1px solid #334155 !important;
    border-radius: 6px !important;
    padding: 0 10px !important;
    font-size: 12px !important;
    font-weight: 500 !important;
    cursor: pointer !important;
    white-space: nowrap !important;
    transition: background 0.15s !important;
  `;
  btnClearAll.onmouseover = () => (btnClearAll.style.background = "#1e293b");
  btnClearAll.onmouseout = () => (btnClearAll.style.background = "#0f172a");

  searchRow.appendChild(searchInput);
  searchRow.appendChild(btnSelectFiltered);
  searchRow.appendChild(btnClearAll);
  controlBox.appendChild(searchRow);

  // Lista com Checkboxes em Dark Mode (scrollable)
  const listContainer = document.createElement("div");
  listContainer.id = "sgp-planos-checkbox-list";
  listContainer.style.cssText = `
    max-height: 200px !important;
    width: 100% !important;
    overflow-y: auto !important;
    border: 1px solid #334155 !important;
    border-radius: 6px !important;
    background: #0f172a !important;
    padding: 6px !important;
    margin-bottom: 10px !important;
  `;

  // Renderiza a lista de planos
  const renderList = (filterTerm = "") => {
    listContainer.innerHTML = "";
    const term = filterTerm.toLowerCase().trim();

    const filtrados = planosOriginal.filter((p) => !term || p.nome.toLowerCase().includes(term));

    if (filtrados.length === 0) {
      listContainer.innerHTML = `
        <div style="padding: 16px; text-align: center !important; color: #64748b; font-size: 13px;">
          Nenhum plano encontrado com "<strong>${filterTerm}</strong>"
        </div>
      `;
      return;
    }

    for (const plano of filtrados) {
      const item = document.createElement("div");
      item.style.cssText = `
        display: flex !important;
        flex-direction: row !important;
        align-items: center !important;
        width: 100% !important;
        padding: 7px 10px !important;
        margin-bottom: 3px !important;
        border-radius: 5px !important;
        cursor: pointer !important;
        font-size: 13px !important;
        color: ${plano.selected ? "#38bdf8" : "#f1f5f9"} !important;
        background: ${plano.selected ? "#1e3a8a" : "transparent"} !important;
        transition: background 0.15s !important;
      `;
      item.onmouseover = () => {
        if (!plano.selected) item.style.background = "#1e293b";
      };
      item.onmouseout = () => {
        if (!plano.selected) item.style.background = "transparent";
      };

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = plano.selected;
      checkbox.style.cssText = `
        width: 16px !important;
        height: 16px !important;
        min-width: 16px !important;
        flex-shrink: 0 !important;
        margin: 0 12px 0 0 !important;
        cursor: pointer !important;
        accent-color: #3b82f6 !important;
      `;

      const nameSpan = document.createElement("span");
      nameSpan.textContent = plano.nome;
      nameSpan.style.cssText = `
        flex: 1 1 auto !important;
        width: auto !important;
        max-width: none !important;
        display: inline-block !important;
        text-align: left !important;
        white-space: normal !important;
        line-height: 1.4 !important;
        color: inherit !important;
        font-size: 13px !important;
        font-weight: normal !important;
      `;

      const toggleSelection = () => {
        plano.selected = checkbox.checked;
        if (plano.selected) {
          manualSelectedIds.add(plano.id);
        } else {
          manualSelectedIds.delete(plano.id);
        }
        item.style.color = plano.selected ? "#38bdf8" : "#f1f5f9";
        item.style.background = plano.selected ? "#1e3a8a" : "transparent";
        syncSelectedPlans();
        updateBadgeAndTags();
      };

      item.onclick = (e) => {
        if (e.target !== checkbox) {
          checkbox.checked = !checkbox.checked;
        }
        toggleSelection();
      };

      checkbox.onchange = () => toggleSelection();

      item.appendChild(checkbox);
      item.appendChild(nameSpan);
      listContainer.appendChild(item);
    }
  };

  // Tags dos selecionados
  const tagsContainer = document.createElement("div");
  tagsContainer.style.cssText = `
    display: flex !important;
    flex-wrap: wrap !important;
    gap: 6px !important;
    margin-bottom: 12px !important;
    max-height: 90px !important;
    overflow-y: auto !important;
    width: 100% !important;
  `;

  const updateBadgeAndTags = () => {
    const selecionados = planosOriginal.filter((p) => p.selected);
    const badge = document.getElementById("sgp-selected-badge");
    if (badge) {
      badge.textContent = `${selecionados.length} selecionado${selecionados.length === 1 ? "" : "s"}`;
      badge.style.background = selecionados.length > 0 ? "#2563eb" : "#334155";
      badge.style.color = selecionados.length > 0 ? "#ffffff" : "#94a3b8";
    }

    tagsContainer.innerHTML = "";
    for (const p of selecionados) {
      const tag = document.createElement("span");
      tag.style.cssText = `
        display: inline-flex !important;
        align-items: center !important;
        gap: 6px !important;
        background: #1e3a8a !important;
        color: #bfdbfe !important;
        border: 1px solid #2563eb !important;
        padding: 3px 9px !important;
        border-radius: 12px !important;
        font-size: 12px !important;
        font-weight: 500 !important;
      `;
      tag.textContent = p.nome;

      const removeBtn = document.createElement("span");
      removeBtn.innerHTML = "&times;";
      removeBtn.style.cssText = "cursor: pointer !important; font-size: 15px !important; font-weight: bold !important; margin-left: 2px !important; color: #93c5fd !important;";
      removeBtn.onclick = (e) => {
        e.stopPropagation();
        p.selected = false;
        manualSelectedIds.delete(p.id);
        syncSelectedPlans();
        renderList(searchInput.value);
        updateBadgeAndTags();
      };

      tag.appendChild(removeBtn);
      tagsContainer.appendChild(tag);
    }
  };

  // Eventos de busca e botões
  searchInput.addEventListener("input", () => {
    renderList(searchInput.value);
  });

  btnSelectFiltered.onclick = () => {
    const term = searchInput.value.toLowerCase().trim();
    for (const p of planosOriginal) {
      if (!term || p.nome.toLowerCase().includes(term)) {
        p.selected = true;
        manualSelectedIds.add(p.id);
      }
    }
    syncSelectedPlans();
    renderList(searchInput.value);
    updateBadgeAndTags();
  };

  btnClearAll.onclick = () => {
    selectedTemplateIds.clear();
    manualSelectedIds.clear();
    for (const p of planosOriginal) {
      p.selected = false;
    }
    syncSelectedPlans();
    searchInput.value = "";
    renderTemplateTree();
    renderList("");
    updateBadgeAndTags();
  };

  controlBox.appendChild(listContainer);
  controlBox.appendChild(tagsContainer);

  // Botão Principal de Ação
  const btnMulti = document.createElement("button");
  btnMulti.id = "btn-busca-multi-sgp";
  btnMulti.type = "button";
  btnMulti.innerHTML = "⚡ BUSCAR E ORGANIZAR POR VENCIMENTO (CONSOLIDAR NA TELA)";
  btnMulti.style.cssText = `
    display: block !important;
    width: 100% !important;
    padding: 12px !important;
    background: #2563eb !important;
    color: #ffffff !important;
    font-weight: 700 !important;
    font-size: 13px !important;
    border: none !important;
    border-radius: 6px !important;
    cursor: pointer !important;
    transition: background 0.2s !important;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.3) !important;
  `;
  btnMulti.onmouseover = () => (btnMulti.style.background = "#1d4ed8");
  btnMulti.onmouseout = () => (btnMulti.style.background = "#2563eb");

  controlBox.appendChild(btnMulti);

  // Modal para Criar Novo Template com Categoria e Subcategoria
  btnOpenCreateModal.onclick = () => {
    const catInput = prompt("1/2 - Informe a CATEGORIA do template:\n(Ex: Residencial, Comercial, Empresarial)", "Residencial");
    if (!catInput?.trim()) return;

    const subCatInput = prompt("2/2 - Informe a SUBCATEGORIA / TIPO DE PLANO:\n(Ex: 600 Megas, 920 Megas, 300 12 Meses)", "600 Megas");
    if (!subCatInput?.trim()) return;

    // Pega os planos que estão marcados no momento ou pergunta se quer associar os marcados
    const selecionados = planosOriginal.filter((p) => p.selected);
    let planIdsToSave: string[] = [];

    if (selecionados.length > 0) {
      planIdsToSave = selecionados.map((p) => p.id);
    } else {
      const termo = prompt(`Nenhum plano marcado na tela. Digite um termo de busca para selecionar automaticamente para este template:\n(Ex: 600)`, subCatInput.replace(/\D/g, "") || "");
      if (termo?.trim()) {
        planIdsToSave = planosOriginal.filter((p) => p.nome.toLowerCase().includes(termo.toLowerCase().trim())).map((p) => p.id);
      }
    }

    if (planIdsToSave.length === 0) {
      alert("Nenhum plano foi associado a este template. Por favor, marque os planos na lista e tente novamente.");
      return;
    }

    const newTpl: CustomTemplate = {
      id: `tpl_${Date.now()}`,
      category: catInput.trim(),
      subCategory: subCatInput.trim(),
      planIds: planIdsToSave,
    };

    templates.push(newTpl);
    selectedTemplateIds.add(newTpl.id);
    try {
      localStorage.setItem(STORAGE_KEY_TEMPLATES, JSON.stringify(templates));
    } catch (_err) {}

    syncSelectedPlans();
    renderTemplateTree();
    renderList(searchInput.value);
    updateBadgeAndTags();
    alert(`✅ Template "${newTpl.category} > ${newTpl.subCategory}" criado com ${newTpl.planIds.length} planos!`);
  };

  // Helper para detectar a coluna de vencimento
  const findVencimentoColIndex = (thead: HTMLTableSectionElement | null, firstRow: HTMLTableRowElement | null): number => {
    const headers = thead ? Array.from(thead.querySelectorAll("th, td")) : firstRow ? Array.from(firstRow.querySelectorAll("th, td")) : [];

    for (let i = 0; i < headers.length; i++) {
      const text = headers[i].textContent?.toLowerCase().trim() || "";
      if (text.includes("venc") || text.includes("vcto") || text.includes("dia v")) {
        return i;
      }
    }
    for (let i = 0; i < headers.length; i++) {
      const text = headers[i].textContent?.toLowerCase().trim() || "";
      if (text.includes("dia") || text.includes("data")) {
        return i;
      }
    }
    return -1;
  };

  // Helper para extrair o valor numérico do vencimento para ordenação
  const parseVencimento = (tr: HTMLTableRowElement, colIdx: number): { key: number; label: string } => {
    if (colIdx < 0) return { key: 999, label: "Sem Vencimento" };
    const cells = tr.querySelectorAll("td, th");
    const cell = cells[colIdx];
    if (!cell) return { key: 999, label: "Sem Vencimento" };
    const text = cell.textContent?.trim() || "";

    // Data completa: DD/MM/YYYY ou DD/MM
    const dateMatch = text.match(/^(\d{1,2})[/-](\d{1,2})([/-](\d{2,4}))?/);
    if (dateMatch) {
      const day = parseInt(dateMatch[1], 10);
      const month = parseInt(dateMatch[2], 10);
      const year = dateMatch[4] ? parseInt(dateMatch[4], 10) : 2026;
      const fullYear = year < 100 ? 2000 + year : year;
      const key = new Date(fullYear, month - 1, day).getTime();
      return { key, label: `Dia ${day < 10 ? "0" : ""}${day}` };
    }

    // Apenas número do dia (ex: 5, 10, 15, 20, 25)
    const numMatch = text.match(/\d+/);
    if (numMatch) {
      const dayNum = parseInt(numMatch[0], 10);
      return { key: dayNum, label: `Dia ${dayNum < 10 ? "0" : ""}${dayNum}` };
    }

    return { key: 999, label: text || "Sem Vencimento" };
  };

  // Insere na página antes do select escondido
  selectPlano.parentNode?.insertBefore(controlBox, selectPlano);

  // Inicializa componentes
  renderTemplateTree();
  renderList();
  updateBadgeAndTags();

  // AÇÃO DE BUSCA ESTRUTURADA E ORGANIZADA POR VENCIMENTO
  btnMulti.onclick = async () => {
    const selecionados = planosOriginal.filter((p) => p.selected);

    if (selecionados.length === 0) {
      alert("Por favor, selecione pelo menos um template ou plano.");
      return;
    }

    btnMulti.disabled = true;
    btnMulti.style.background = "#475569";
    btnMulti.innerHTML = `⏳ Buscando ${selecionados.length} planos selecionados...`;

    const form = selectPlano.closest("form") || document.querySelector("form");
    const params = new URLSearchParams();
    if (form) {
      const formData = new FormData(form);
      for (const [k, v] of formData.entries()) {
        if (k !== "plano" && typeof v === "string") {
          params.append(k, v);
        }
      }
    }

    // Busca os dados de cada plano selecionado
    const resultadosPorPlano = new Map<string, { rows: ParsedClientRow[]; nome: string }>();
    let cabecalhoHtml = "";
    let totalGeral = 0;
    let vencColIdx = -1;

    for (let i = 0; i < selecionados.length; i++) {
      const p = selecionados[i];
      btnMulti.innerHTML = `⏳ [${i + 1}/${selecionados.length}] Buscando: ${p.nome}...`;

      const searchParams = new URLSearchParams(params.toString());
      searchParams.set("plano", p.id);
      const url = `${window.location.pathname}?${searchParams.toString()}`;

      try {
        const resp = await fetch(url);
        const html = await resp.text();
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, "text/html");

        const tabela = doc.querySelector<HTMLTableElement>("table.table, table.table-striped, #tabela_resultado, table");

        if (tabela) {
          const thead = tabela.querySelector("thead");
          const tbody = tabela.querySelector("tbody") || tabela;
          const trs = Array.from(tbody.querySelectorAll("tr"));
          const firstRow = trs[0] || null;

          if (!cabecalhoHtml) {
            cabecalhoHtml = thead ? thead.outerHTML : firstRow ? firstRow.outerHTML : "";
            vencColIdx = findVencimentoColIndex(thead, firstRow);
          }

          const dadosTrs = tbody.tagName === "TBODY" ? trs : trs.slice(1);
          const parsedRows: ParsedClientRow[] = dadosTrs.map((tr) => {
            const venc = parseVencimento(tr, vencColIdx);
            return {
              html: tr.outerHTML,
              vencKey: venc.key,
              vencLabel: venc.label,
            };
          });

          // Ordena linhas pelo vencimento crescente (dia 5, 10, 15, 20...)
          parsedRows.sort((a, b) => a.vencKey - b.vencKey);

          resultadosPorPlano.set(p.id, { rows: parsedRows, nome: p.nome });
          totalGeral += parsedRows.length;
        }
      } catch (err) {
        console.error("Erro ao buscar plano:", p.nome, err);
      }
    }

    // MONTA O RELATÓRIO ESTRUTURADO: CATEGORIA -> SUBCATEGORIA (ORDENADO POR VENCIMENTO)
    const secoesHtml: string[] = [];
    const planosProcessados = new Set<string>();

    // 1. Processa templates selecionados
    const activeTemplates = templates.filter((t) => selectedTemplateIds.has(t.id));
    const templatesPorCategoria = new Map<string, CustomTemplate[]>();
    for (const tpl of activeTemplates) {
      if (!templatesPorCategoria.has(tpl.category)) {
        templatesPorCategoria.set(tpl.category, []);
      }
      templatesPorCategoria.get(tpl.category)?.push(tpl);
    }

    for (const [catName, tplList] of templatesPorCategoria.entries()) {
      // Header da Categoria principal (Ex: RESIDENCIAL)
      secoesHtml.push(`
        <tr style="background: #0f172a !important; color: #38bdf8 !important; font-weight: 800 !important;">
          <td colspan="100" style="padding: 10px 14px !important; font-size: 15px !important; background: #0f172a !important; color: #38bdf8 !important; border-top: 3px solid #2563eb !important; text-transform: uppercase;">
            📂 CATEGORIA: ${catName}
          </td>
        </tr>
      `);

      for (const tpl of tplList) {
        const allTplRows: ParsedClientRow[] = [];

        for (const pid of tpl.planIds) {
          planosProcessados.add(pid);
          const res = resultadosPorPlano.get(pid);
          if (res && res.rows.length > 0) {
            for (const r of res.rows) {
              allTplRows.push(r);
            }
          }
        }

        // Ordena todos os clientes da subcategoria por vencimento crescente (dia 5, 10, 15, 20...)
        allTplRows.sort((a, b) => a.vencKey - b.vencKey);

        // Header da Subcategoria / Template (Ex: 300 Megas, 600 Megas)
        secoesHtml.push(`
          <tr style="background: #1e3a8a !important; color: #ffffff !important; font-weight: 700 !important;">
            <td colspan="100" style="padding: 8px 14px !important; font-size: 13px !important; background: #1e3a8a !important; color: #ffffff !important; border-top: 2px solid #3b82f6 !important;">
              📁 ${tpl.subCategory} — <span style="color: #93c5fd;">Total: ${allTplRows.length} cliente${allTplRows.length === 1 ? "" : "s"}</span>
            </td>
          </tr>
        `);

        for (const r of allTplRows) {
          secoesHtml.push(r.html);
        }
      }
    }

    // 2. Processa planos avulsos selecionados
    const planosAvulsos = selecionados.filter((p) => !planosProcessados.has(p.id));
    if (planosAvulsos.length > 0) {
      secoesHtml.push(`
        <tr style="background: #0f172a !important; color: #94a3b8 !important; font-weight: 800 !important;">
          <td colspan="100" style="padding: 10px 14px !important; font-size: 14px !important; background: #0f172a !important; color: #94a3b8 !important; border-top: 3px solid #475569 !important; text-transform: uppercase;">
            📂 OUTROS PLANOS SELECIONADOS
          </td>
        </tr>
      `);

      for (const p of planosAvulsos) {
        const res = resultadosPorPlano.get(p.id);
        if (res && res.rows.length > 0) {
          res.rows.sort((a, b) => a.vencKey - b.vencKey);
          secoesHtml.push(`
            <tr style="background: #1e3a8a !important; color: #ffffff !important; font-weight: 700 !important;">
              <td colspan="100" style="padding: 8px 14px !important; font-size: 13px !important; background: #1e3a8a !important; color: #ffffff !important; border-top: 2px solid #3b82f6 !important;">
                📁 ${p.nome} — <span style="color: #93c5fd;">${res.rows.length} cliente${res.rows.length === 1 ? "" : "s"}</span>
              </td>
            </tr>
          `);
          for (const r of res.rows) {
            secoesHtml.push(r.html);
          }
        }
      }
    }

    let containerTabela = document.querySelector("table.table, table.table-striped, table")?.parentElement;

    if (!containerTabela && form) {
      containerTabela = document.createElement("div");
      form.parentNode?.appendChild(containerTabela);
    }

    if (containerTabela) {
      containerTabela.innerHTML = `
        <div style="background: #1e293b; padding: 14px 18px; margin: 20px 0 12px 0; border: 1px solid #3b82f6; border-radius: 8px; color: #f8fafc;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <div>
              <h4 style="margin: 0 0 4px 0; color: #60a5fa; font-size: 15px;">✅ Relatório Organizado por Vencimento Gerado com Sucesso!</h4>
              <p style="margin: 0; color: #cbd5e1; font-size: 13px;">Total Geral: <strong style="color: #38bdf8; font-size: 14px;">${totalGeral} registros</strong> em ${selecionados.length} planos consultados.</p>
            </div>
            <button id="btn-copiar-tabela-sgp" type="button" style="background: #10b981; color: white; border: none; padding: 9px 18px; border-radius: 6px; font-weight: 700; font-size: 13px; cursor: pointer; transition: background 0.15s; box-shadow: 0 2px 6px rgba(16, 185, 129, 0.3);">
              📋 Copiar Tabela Inteira
            </button>
          </div>
        </div>
        <table id="tabela-consolidada-sgp" class="table table-bordered table-striped" style="width: 100%; margin-top: 10px;">
          ${cabecalhoHtml}
          <tbody>
            ${secoesHtml.length > 0 ? secoesHtml.join("") : `<tr><td colspan="100" style="text-align: center; padding: 20px; color: #94a3b8;">Nenhum cliente encontrado nos planos selecionados.</td></tr>`}
          </tbody>
        </table>
      `;

      // Botão de cópia rápida formatada
      const btnCopiar = document.getElementById("btn-copiar-tabela-sgp");
      if (btnCopiar) {
        btnCopiar.onclick = () => {
          const tabelaConsolidada = document.getElementById("tabela-consolidada-sgp");
          if (tabelaConsolidada) {
            try {
              const range = document.createRange();
              range.selectNode(tabelaConsolidada);
              const selection = window.getSelection();
              if (selection) {
                selection.removeAllRanges();
                selection.addRange(range);
                document.execCommand("copy");
                selection.removeAllRanges();
                btnCopiar.innerText = "✅ Copiado com Sucesso!";
                setTimeout(() => {
                  btnCopiar.innerText = "📋 Copiar Tabela Inteira";
                }, 2000);
              }
            } catch (err) {
              console.error("Falha ao copiar:", err);
            }
          }
        };
      }
    }

    btnMulti.disabled = false;
    btnMulti.style.background = "#2563eb";
    btnMulti.innerHTML = "⚡ BUSCAR E ORGANIZAR POR VENCIMENTO (CONSOLIDAR NA TELA)";
  };
}
