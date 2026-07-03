# Análise de Problemas e Melhorias — Nexus SGP

> **Gerado em:** 2026-07-03  
> **Escopo:** Todo o código-fonte em `src/`  
> **Metodologia:** Auditoria combinada de segurança, desempenho, qualidade de código e acessibilidade

---

## 🔴 Segurança

### Crítico

| ID | Arquivo | Linha | Problema | Severidade |
|----|---------|-------|----------|------------|
| S-01 | `src/background/index.ts` | 91–116 | **Open fetch proxy (SSRF)** — `fetch(message.url)` aceita URLs arbitrárias sem validação de origem, com `credentials: "include"`. Permite exfiltração de cookies e varredura de rede interna. | **Crítico** |

**Sugestão:** Validar `message.url` contra origens permitidas antes de fazer fetch:

```ts
const ALLOWED_ORIGINS = ["http://201.158.20.35:8000", "http://201.158.20.53:8000"];
const url = new URL(message.url);
if (!ALLOWED_ORIGINS.some(o => url.origin === o)) {
  sendResponse({ success: false, error: "URL not allowed" });
  return;
}
```

### Alto

| ID | Arquivo | Linha | Problema | Severidade |
|----|---------|-------|----------|------------|
| S-02 | `src/content/index.tsx` | 28 | **Token CSP exposto no DOM** — `document.documentElement.dataset.sgpToken = token` — qualquer script na página (inclusive scripts de terceiros) pode ler o token de autenticação do bridge de eventos. | **Alto** |
| S-03 | `src/background/index.ts` | 26–27 | **OPEN_TAB sem validação de URL** — `chrome.tabs.create({ url: message.url })` permite que qualquer sender abra URLs arbitrárias. | **Alto** |
| S-04 | `src/background/index.ts` | 12–202 | **Ausência de validação de sender** — `_sender.id`, `_sender.origin`, `_sender.url` nunca são verificados em nenhum handler de mensagem. | **Alto** |
| S-05 | `scripts/extract-icons.mjs` | 62 | **`new Function()`** equivalente a `eval()` — executa conteúdo de arquivo como código JavaScript. Risco em caso de supply-chain attack. | **Alto** |

**Sugestão S-02:** Usar `WeakMap` closure-based em vez de expor o token no DOM. O `inject.js` deve ser gerado dinamicamente com o token embutido como variável.

**Sugestão S-04:** Para operações sensíveis (OPEN_TAB, FETCH_*), verificar `_sender.id === chrome.runtime.id` ou validar `_sender.origin`.

### Médio

| ID | Arquivo | Linha | Problema | Severidade |
|----|---------|-------|----------|------------|
| S-06 | `src/lib/sessionFlags.ts` | 84–91 | **Fallback de token fraco** — `Math.random()` não é criptograficamente seguro. | **Médio** |
| S-07 | `src/modules/migracao/hooks/useMigration.ts` | 133–134 | **Validação de token invertida** — token ausente (`undefined`/`null`) passa pelo guard. Evento `SGP_SESSION_DISCONNECTED_CONFIRMED` forjado sem token é aceito. | **Médio** |
| S-08 | `src/lib/schemas.ts` | 42–104 | **Credenciais em plaintext no storage** — `onuLogin`, `onuPassword`, `wifiPassword` armazenadas sem criptografia. | **Médio** |

**Sugestão S-06:** Substituir por `crypto.getRandomValues(new Uint8Array(16))`.

**Sugestão S-07:** Mudar condicional para `if (!token || token !== getSessionToken())`.

### Baixo

| ID | Arquivo | Linha | Problema | Severidade |
|----|---------|-------|----------|------------|
| S-09 | `src/lib/schemas.ts` | múltiplas | `.passthrough()` permite propriedades arbitrárias em todos os schemas. | **Baixo** |
| S-10 | `src/lib/storage.ts` | 280, 296 | **Spread merge sem validação** — `{ ...current, ...settings }` permite chaves arbitrárias. | **Baixo** |
| S-11 | `src/lib/sessionFlags.ts` | 74–94 | **Token nunca rotacionado** — gerado uma vez por página, sem renovação. | **Baixo** |

---

## 🟠 Desempenho

### Alto

| ID | Arquivo | Linha | Problema |
|----|---------|-------|----------|
| P-01 | Todo código | — | **Zero `React.memo`** em todo o codebase. ✅ **CORRIGIDO**: Adicionado `memo` em 17 componentes. |
| P-02 | `src/content/Sidebar.tsx` | 45–75 | `updateData` com `[data]` no dependency array — recriado a cada mudança de estado. ✅ **CORRIGIDO**: Substituído por `dataRef` + `[]` como dep. |
| P-03 | `src/content/hooks/useMigrationAutomation.ts` | 76, 180, 226, 315, 471, 581, 609, 643, 663 | **10+ `setTimeout` sem cleanup** — promises soltas. ✅ **CORRIGIDO**: Criado `timeoutRefs` ref + `trackTimeout()` + `useEffect` cleanup. Todos os callbacks adicionados ao Set. |
| P-04 | `src/background/index.ts` | 214–215 | `Object.keys(changes).forEach(async ...)` — promises soltas. ✅ **CORRIGIDO**: Substituído por `for...of` com try/catch. |
| P-05 | `src/modules/migracao/MigrationModule.tsx` | 725 linhas | **Componente monolítico**. ⏭️ **NÃO CORRIGIDO**: Requer refatoração estrutural. |

### Médio

| ID | Arquivo | Linha | Problema |
|----|---------|-------|----------|
| P-07 | `src/modules/migracao/hooks/useMigration.ts` | 267–340 | `ctxRef.current` reatribuído a cada render com cópia completa de 35+ campos. ✅ **CORRIGIDO**: Removida inicialização redundante, agora cria 1 objeto por render. |
| P-08 | `src/background/index.ts` | 124 | `chrome.storage.local.get(null)` — carrega **todas** as chaves. ✅ **CORRIGIDO**: Adicionado `activeMigrationKeys` Set, inicializado com `get(null)` uma vez, mantido por `onChanged`. Usa `get(Array.from(activeMigrationKeys))` em `CHECK_ACTIVE_MIGRATION`. |
| P-09 | `src/lib/storage.ts` | 351 | `get(null)` em `clearAllBackups`. ✅ **CORRIGIDO**: Adicionado `backupKeys` Set, rastreado em `updateData` (Sidebar.tsx) e `removeBackup`. `clearAllBackups` usa o Set. |
| P-10 | `src/content/hooks/useMigrationAutomation.ts` | 84–85, 101–102, 114 | Múltiplas queries DOM. ✅ **CORRIGIDO**: Cache de `document.body.innerText.toLowerCase()` em `handleCancel` (3 chamadas → 1). Reutilização de `input` em `handleSetFixedIp` ao invés de re-query. |
| P-11 | `src/modules/migracao/MigrationModule.tsx` | 206–213 | `getModelFlags`, `buildSteps`, `getCurrentStep` sem memoização. ✅ **CORRIGIDO**: Envoltos em `useMemo`. |
| P-12 | `src/modules/migracao/hooks/useMigration.ts` | 587–589 | `setInterval` chama `run()` async sem try/catch. ✅ **CORRIGIDO**: Adicionado try/catch no callback. |
| P-13 | `src/content/Sidebar.tsx` | 288–299 | `queueProps` criado como literal a cada render. ✅ **CORRIGIDO**: Envolto em `useMemo`. |
| P-14 | Todo codebase | 100+ | **Console.log em produção**. ✅ **CORRIGIDO**: Monkey-patch em `content/index.tsx` suprime `console.log`/`console.debug` em builds de produção via `import.meta.env.DEV`. |

### Baixo

| ID | Arquivo | Linha | Problema |
|----|---------|-------|----------|
| P-15 | `src/lib/notifications.ts` | 75 | `setTimeout` sem close do `AudioContext`. ✅ **CORRIGIDO**: `clearTimeout` + `close()` no `onended`. |
| P-16 | `src/content/index.tsx` | 32–50 | Monkey-patch do console. ✅ **CORRIGIDO**: Adicionado `import.meta.env.DEV` para suprimir logs em produção. |
| P-17 | `src/modules/migracao/hooks/useMigration.ts` | 592 | `isProcessing.current` em dep array de `useEffect`. ✅ **CORRIGIDO**: Removido `isProcessing.current`. |

---

## 🔵 Qualidade de Código

### Alto

| ID | Arquivo | Linha | Problema |
|----|---------|-------|----------|
| Q-01 | `src/lib/schemas.ts` | 23 | **`stepId` sem `.catch()`** — se um step ID inválido aparecer, todo o schema de `completedSteps` quebra. |
| Q-02 | `src/styles/**/*.css` | ~50+ | **Cores hardcoded** — `#07070d`, `#fff`, `#ef4444`, `#f59e0b` etc. fora dos tokens CSS. |
| Q-03 | `src/modules/migracao/MigrationModule.tsx` | 1 | **Import `React` não utilizado** — `jsx: react-jsx` torna o import desnecessário. |
| Q-04 | `src/styles/components/migration.css` | 1219 | **CSS monolítico** — dezenas de seletores não relacionados no mesmo arquivo. |

### Médio

| ID | Arquivo | Linha | Problema |
|----|---------|-------|----------|
| Q-05 | `src/types/migration.ts` | 34 | **`session_disconnected` em snake_case** — inconsistente com o resto do codebase (camelCase). |
| Q-06 | `src/lib/schemas.ts` | múltiplas | **12 campos optional sem `.catch()`** — perda silenciosa de dados se o storage corromper. |
| Q-07 | `src/App.tsx`, `src/content/Sidebar.tsx`, `src/content/components/WorkPace.tsx`, `StepList.tsx`, `StatusBadge.tsx`, `DataPreview.tsx` | — | **6 exports default** — violam a convenção "named exports only" do AGENTS.md. |
| Q-08 | `src/modules/migracao/MigrationContainer.tsx` | múltiplas | **Prop drilling excessivo** — 50+ props repassadas entre componentes. |
| Q-09 | `src/content/hooks/useMigrationAutomation.ts` | 474 | `document.querySelectorAll("input")` — seleciona todos os inputs da página. |
| Q-10 | `src/lib/sgp/origem.ts` | 424–466 | **Patche de `window.confirm` sem finally** — se uma exceção ocorrer entre patch e restauração, `confirm` fica modificado. |
| Q-11 | `src/background/index.ts` | 92–116 | **Fetch duplicado** — `FETCH_AUTOCOMPLETE` e `FETCH_TEXT` têm lógica quase idêntica. |
| Q-12 | `src/lib/sgp/origem.ts` | 30+ | **Padrão `await sleep(N)` repetido** — sem função `sleep()` utilitária. |
| Q-13 | `src/lib/schemas.ts` | 40+ | `.passthrough().catch(defaults)` — o `.catch()` de topo é redundante quando todos os campos já têm `.catch()`. |

### Baixo

| ID | Arquivo | Linha | Problema |
|----|---------|-------|----------|
| Q-14 | `src/vite-env.d.ts` | 9–11 | `interface Window {}` vazia — mas `_auth_fill_triggered` ainda usado como window global. |
| Q-15 | `src/lib/notifications.ts` | 11 | `window as unknown as { webkitAudioContext }` — anti-pattern de type cast. |
| Q-16 | `src/styles/utilities.css` | 197, 307 | `.sgp-cursor-pointer` e `.sgp-cursor-wait` duplicados. |
| Q-17 | `src/lib/constants.ts` | — | IPs hardcoded (`.35` e `.53`) — sem configuração por ambiente. |
| Q-18 | `src/modules/servicos/` | — | `automation/` e `components/` ausentes — estrutura incompleta comparada aos outros módulos. |

---

## 🟢 Acessibilidade

### Alto

| ID | Arquivo | Linha | Problema |
|----|---------|-------|----------|
| A-01 | `src/content/components/StepList.tsx` | 31–39 | `<li>` com `onClick` sem `role="button"`, `tabIndex`, ou `onKeyDown`. |
| A-02 | `src/modules/migracao/MigrationModule.tsx` | 376–391 | `<div>` com `onClick` (cabeçalho "ETAPAS DA MIGRAÇÃO") sem suporte a teclado. |
| A-03 | `src/content/components/SidebarQueue.tsx` | 22–23 | Modal usa `<div>` sem `role="dialog"`, `aria-modal`, ou gerenciamento de foco. |
| A-04 | `src/content/components/SharedQueuePanel.tsx` | 136–160 | Itens da fila são `<div>` com `onClick` sem suporte a teclado. |
| A-05 | `src/styles/utilities.css:352`, `buttons.css:22` | — | `:focus-visible` definido apenas em `.sgp-btn` — elementos `<div>/<span>/<li>` clicáveis sem indicador de foco. |

### Médio

| ID | Arquivo | Linha | Problema |
|----|---------|-------|----------|
| A-06 | `src/content/components/` (múltiplos) | — | **~25 botões de ícone sem `aria-label`** — botões "Fechar", "Limpar", "−" etc. |
| A-07 | `src/content/components/ContractSearch.tsx` | 101–119 | Botão de busca com `font-size: "0"` e ícone 🔍 sem `aria-label`. |
| A-08 | `src/styles/buttons.css` | 154–161 | `.sgp-btn-alert-pulse`: `#ffffff` em gradiente âmbar → vermelho — contraste ~3.4:1 (falha WCAG AA). |
| A-09 | `src/styles/components/migration.css` | 768–771 | `.sgp-module-section-subtitle`: `rgba(255,255,255,0.4)` — contraste ~4.3:1 (falha WCAG AA). |
| A-10 | `src/styles/components/migration.css` | 872 | `.sgp-module-service-price.unchecked`: mesmo problema de contraste. |
| A-11 | `src/styles/components/forms.css` | 92–96 | Switches com `opacity: 0` — foco de teclado invisível. |
| A-12 | `src/content/components/WorkPace.tsx` | 189–194 | `<span>` com `onClick` sem suporte a teclado. |

### Baixo

| ID | Arquivo | Linha | Problema |
|----|---------|-------|----------|
| A-13 | `src/modules/servicos/ServicosModule.tsx` | 278–303 | Opções de serviço como `<div>` com checkbox — deveriam ser `<label>`. |
| A-14 | `src/content/components/StatusBadge.tsx` | 40–43 | Status sem `aria-live` — leitores de tela não anunciam mudanças. |
| A-15 | `src/modules/servicos/ServicosModule.tsx` | 407–429 | Log container sem `aria-live="polite"`. |
| A-16 | `src/content/components/DataPreview.tsx` | 33–63 | Pares label/valor em `<div>` — mais semântico como `<dl>`. |
| A-17 | `src/content/index.tsx` | — | Shadow DOM root sem `lang="pt-BR"`. |

---

## 📊 Resumo por Categoria

| Categoria | Crítico | Alto | Médio | Baixo | Total | Corrigidos |
|-----------|---------|------|-------|-------|-------|------------|
| 🔴 Segurança | 1 | 4 | 3 | 3 | **11** | **0** |
| 🟠 Desempenho | 0 | 6 | 9 | 3 | **18** | **14** |
| 🔵 Qualidade | 0 | 4 | 10 | 5 | **19** | **0** |
| 🟢 Acessibilidade | 0 | 5 | 7 | 5 | **17** | **0** |
| **Total** | **1** | **19** | **29** | **16** | **65** | **14** |

> **14 issues de desempenho corrigidas** (P-01, P-02, P-03, P-04, P-07, P-08, P-09, P-10, P-11, P-12, P-13, P-14, P-15, P-17). Build verificado com `npm run build:fast` (tsc + vite, 0 erros). Lint (`npm run lint`) e format (`npm run format`) passaram sem warnings.

## 🎯 Prioridades de Correção (Atualizado)

### Must fix (impacto imediato)

1. **[S-01]** SSRF no proxy de fetch do background
2. **[S-02]** Token CSP exposto no dataset do DOM
3. **[S-04]** Ausência de validação de sender em todas as mensagens
4. **[S-07]** Validação de token invertida
5. **[Q-01]** Adicionar `.catch()` no schema `stepId`

### Should fix (médio prazo)

6. **[Q-02]** Substituir cores hardcoded por CSS custom properties
7. **[A-01 a A-04]** Adicionar `role`, `tabIndex`, `onKeyDown` em elementos clicáveis
8. **[P-08/P-09]** Substituir `get(null)` por queries com prefixo
9. **[Q-05]** Renomear `session_disconnected` para `sessionDisconnected`
10. **[Q-07]** Converter exports default para named exports

### Nice to fix (baixo esforço, médio impacto)

11. **[A-06]** Adicionar `aria-label` em botões de ícone
12. **[Q-16]** Remover classes CSS duplicadas
