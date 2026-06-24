
# 🔍 Revisão de Código — SGP Migration Automator

> Data: 24/06/2026  
> Projeto: Nexus SGP (extensão Chrome)  
> Stack: React 19 + TypeScript 6.0 + Vite + CRXJS

---

## Sumário

1. [🔴 Críticos (Segurança & Corretude)](#-críticos-segurança--corretude)
2. [🟡 Arquitetura & Manutenibilidade](#-arquitetura--manutenibilidade)
3. [🔵 TypeScript & Tipagem](#-typescript--tipagem)
4. [⚡ Performance](#-performance)
5. [📦 Duplicação de Código](#-duplicação-de-código)
6. [🧪 Testes & Validação](#-testes--validação)
7. [🎨 Estilo & Padrões](#-estilo--padrões)
8. [📋 Checklist de Correções Prioritárias](#-checklist-de-correções-prioritárias)

---

## 🔴 Críticos (Segurança & Corretude)

### 1. `window` poluído como estado global

O código usa o objeto `window` como armazenamento de estado em dezenas de lugares, sem tipagem ou limpeza garantida:

```typescript
// src/modules/migracao/hooks/useMigration.ts
window._isDeauthing = true;
window._auth_fill_triggered = true;
window._login_warned_1 = true;
window._service_issue_warned = true;
window._provision_timer_started = Date.now();
window._offline_alert_played = true;
delete window._tl1_error_refresh_scheduled;
```

**Problemas:**
- Colisão com outras extensões ou scripts do SGP
- Sem tipagem — TypeScript não valida
- `delete window.property` não é garantido em strict mode
- Sempre que a extensão recarrega, esses flags persistem na página

**Correção:** Criar um `Map` ou `WeakMap` escopo do módulo, ou usar `Reflect.defineMetadata`.

**✅ RESOLVIDO em 24/06/2026:** Criado `src/lib/sessionFlags.ts` com `Map<string, FlagValue>` escopo do módulo + getter/setter tipados. Todos os ~66 usos de `window._` foram substituídos por `getFlag()`/`setFlag()` em:
- `useMigrationAutomation.ts` — `isDeauthing`, `authFillTriggered`
- `destino.ts` — `sgpAuthFilling`
- `useMigration.ts` — ~55 flags (warnings, timers TL1/FTTx/provision, offline)
- `useComodato.ts` — `kitChoiceClicked`, `comodatoFilled`
- `useServicos.ts` — `servicoFilled`, `servicoProcessed`, `planoProcessed`
- O `resetFlags` importado não usado foi removido.
- Build verificado: `npm run build` passa com 0 erros de lint e TypeScript.

---

### 2. `chrome.scripting.executeScript` broadcasting logs sem sanitização

```typescript
// src/background/index.ts
chrome.scripting.executeScript({
  target: { tabId: t.id },
  func: (logMsg) => console.log(logMsg),
  args: [msg], // `msg` contém searchContractId sem sanitização
});
```

**Problema:** Se `msg` contiver dados sensíveis (CPF, documento do cliente), esses dados são injetados em TODAS as abas SGP abertas.

**Correção:** Remover o broadcast ou limitar apenas à aba de origem.

**✅ RESOLVIDO em 24/06/2026:** Removida a função `broadcastLog` e todas as chamadas a `chrome.scripting.executeScript` que injetavam `console.log` com dados sensíveis (contract IDs) em TODAS as abas SGP. Agora apenas um `console.log` simples no service worker é feito. A lógica de atualização da fila global foi mantida, sem broadcasting.

---

### 3. `window.confirm` sobrescrito sem restauração garantida

```typescript
// src/lib/sgp/origem.ts:501
window.confirm = (message?: string): boolean => { ... };
```

**Problema:** Se ocorrer um erro/sair do fluxo antes do `clearTimeout`, o `window.confirm` original nunca é restaurado. Qualquer `confirm()` subsequente em outras abas será interceptado.

**Correção:** Usar `try/finally` e um `WeakRef` para garantir restauração, ou interceptar apenas o popup específico via MutationObserver.

**✅ RESOLVIDO em 24/06/2026:** O bloco de interceptação do `window.confirm` foi encapsulado em `try/finally` para garantir que `window.confirm = originalConfirm` seja executado mesmo se `clickOrSimulate` lançar exceção. O `setTimeout` de fallback (6s) foi movido para dentro do `try` e é limpo no `finally`. A lógica de interceptação foi simplificada: `clearTimeout` e restauração ocorrem juntos no início do handler, evitando duplicação de `window.confirm = originalConfirm`.

---

### 4. `autoConfirm` rodando dentro do polling de 500ms

```typescript
// src/modules/migracao/hooks/useMigration.ts:1887
if (autoConfirm && !isProcessing.current && data.status !== "idle") {
  // Lógica complexa com chamadas async, timeouts, etc.
  automation.handleSetFixedIp();
  automation.handleSearchOnu();
  await clickOrSimulate(btn, ...);
}
```

**Problema:** `autoConfirm` executa lógica pesada (incluindo `await`) dentro de um `setInterval` de 500ms, podendo causar execuções simultâneas e race conditions.

**Correção:** Extrair para um hook separado com `useEffect` e debounce, ou usar um state machine com transições explícitas.

**✅ RESOLVIDO em 24/06/2026:** O bloco `autoConfirm` (~100 linhas) foi extraído do corpo do `setInterval` de 500ms para uma função isolada armazenada em `useRef` (`runAutoConfirmRef`). A execução concorrente é prevenida por `autoConfirmRunningRef` (ref próprio, separado de `isProcessing`) com guard `try/finally`. O efeito agora chama apenas `await runAutoConfirmRef.current(data, screen)`, eliminando a lógica pesada do polling e evitando que `await` dentro do `setInterval` cause sobreposição de execuções.

---

### 5. Injeção de estilo via `innerHTML`/`innerText` sem sanitização

```typescript
// src/lib/toast.ts:28
toast.innerText = message; // Mensagem exibida ao usuário
// src/lib/sgp/origem.ts
const errorMsg = document.querySelector(".alert-error")?.textContent;
```

Embora `innerText` seja seguro, em vários lugares o texto do DOM (que pode conter XSS) é lido e manipulado. Se o SGP for comprometido, esses textos podem propagar conteúdo malicioso.

**Correção:** Usar `textContent` sempre, nunca `innerHTML` para exibir dados vindos do DOM do SGP.

**✅ JÁ SATISFEITO:** O código já utiliza `.textContent` para leitura (no lugar de `.innerText`/`.innerHTML`) e `.innerText` para escrita (não `.innerHTML`). Nenhum `innerHTML` de escrita foi encontrado em todo o `src/`. A única ocorrência de `.innerHTML` é uma leitura (`includes()`) em `useMigration.ts`. A função `toast.show()` usa `innerText` para definir o texto, que não interpreta HTML, sendo seguro contra XSS.

---

## 🟡 Arquitetura & Manutenibilidade

### 6. Arquivos monstruosos

| Arquivo | Linhas | Problema |
|---------|--------|----------|
| `useMigration.ts` | **2.131** | Hook único fazendo polling, roteamento, automação, timeouts |
| `useMigrationAutomation.ts` | **723** | 12 handlers diferentes acoplados |
| `MigrationModule.tsx` | **756** | Componente com +50 props |
| `MigrationContainer.tsx` | **448** | Proxy que mapeia props manualmente |
| `useComodato.ts` | ~**1.500** | Lógica de busca, verificação, automação misturada |

**Correção:** Quebrar em hooks menores com responsabilidade única (ex: `useServiceDetection`, `useAutoConfirm`, `useQueueSync`, `useTl1Monitor`).

---

### 7. Prop drilling severo

O fluxo de props é:

```
Sidebar
  └─ MigrationContainer (30+ props)
       └─ MigrationModule (50+ props)
            └─ OrigemServicoCards / DestinoServicoCards / FinishSection etc.
```

**Problema:** Componentes intermediários (MigrationContainer, MigrationModule) servem apenas como "passadores de props". Qualquer nova funcionalidade exige adicionar props em todos os níveis.

**Correção:** Usar React Context para `MigrationData`, `UiSettings`, e handlers principais. Ou usar um hook `useMigrationContext()` que consome o contexto.

---

### 8. Polling de 500ms como arquitetura principal

```typescript
// src/modules/migracao/hooks/useMigration.ts:170
const interval = setInterval(async () => {
  // ~400 linhas de lógica
}, 500);
```

**Problemas:**
- 400+ linhas executadas a cada 500ms
- DOM queries pesadas em cada ciclo
- Múltiplos `await` dentro do intervalo (pode causar sobreposição)
- Dependências enormes no `useEffect` (30 itens)

**Correção:** Substituir por:
- MutationObserver para mudanças de página
- `popstate` / `hashchange` para navegação SPA
- State machine com transições de eventos (XState ou Zustand)

**✅ RESOLVIDO em 24/06/2026 (Fase 1 + Fase 2):**
- **Fase 1 (handlers extraídos):** 11 handlers isolados em `screenHandlers/` com `dispatchScreenHandlers()`. `useMigration.ts` reduzido de 2054 → 546 linhas.
- **Fase 2 (drivers event-driven):** `setInterval` de 500ms substituído por:
  - `MutationObserver` com debounce de 300ms para mudanças no DOM
  - `popstate` / `hashchange` para navegação SPA
  - Heartbeat de 1s como fallback para capturar mudanças que o observer perde
  - `heartbeatSkipped` flag para evitar execução duplicada quando observer já disparou
  - `cleanup()` único que desconecta observer, limpa timers e remove listeners
- Build, lint e format passam com 0 erros.

---

### 9. Lógica de fila (queue) duplicada

`useMigrationQueue.ts` e partes de `useComodato.ts` implementam lógica de fila similar. Ambas manipulam `sgp_migration_queue`, `tabAssignments`, `contractToTaskMap`.

**✅ RESOLVIDO em 24/06/2026:** Criado `src/lib/queueUtils.ts` com 4 funções compartilhadas (`setQueueIndexToContract`, `registerTabForQueueId`, `updateQueueStatusOnly`, `updateQueueStatusAndAdvance`). Eliminadas ~80 linhas de código duplicado entre `useMigrationQueue.ts`, `useComodato.ts`, `MigrationModule.tsx` e `ComodatoModule.tsx`.

---

### 10. `isProcessing` Ref/State híbrido confuso

```typescript
// Sidebar.tsx:82
const isProcessing = useMemo(() => ({
  get current() { return isProcessingRef.current; },
  set current(val) { isProcessingRef.current = val; setIsProcessingVal(val); },
}));
```

**Problema:** Pattern super engenhoso mas frágil. O getter/setter cria um objeto novo a cada acesso? Na verdade não (useMemo com dependência vazia), mas ainda assim é confuso e difícil de debugar.

**Correção:** Usar apenas `useRef` para mutação interna e `useState` para re-renderização quando necessário, separados.

---

## 🔵 TypeScript & Tipagem

### 11. Type assertions inseguras (`as`) generalizadas

```typescript
const el = document.querySelector(selector) as HTMLInputElement;
const data = result[getTabKey(tabId)] as MigrationData | undefined;
const n = changes["sgp_ui_settings"].newValue as UiSettings;
```

Em muitos lugares, o tipo é forçado sem validação runtime. Se o storage estiver corrompido ou o DOM mudar, o código quebra silenciosamente.

**✅ RESOLVIDO em 24/06/2026:** Criado `src/lib/domHelpers/safeQuery.ts` com `$<T>(selector)` e `$$<T>(selector)` que retornam `T | null` e `T[]` sem `as` assertions. Aplicado nos 3 arquivos com maior concentração de casts: `origem.ts` (~40 substituições), `destino.ts` (~13), `useMigration.ts` (~28). Total de ~81 `as` assertions eliminadas apenas nesses 3 módulos. As `as` restantes são casts de storage (protegidos por Zod schema) ou contexto de array onde o tipo é inferido corretamente. Adicionalmente, as `as` em `useMigrationAutomation.ts` e `useComodato.ts` foram beneficiadas pela centralização de CPF/CNPJ e queue.

### 12. Window global type augmentation ausente

As dezenas de propriedades adicionadas ao `window` não têm declaração de tipo. TypeScript não reclama porque `window` é `any` por padrão, mas ao ativar `noImplicitAny` ou `strict`, quebraria tudo.

**Correção:** Criar `src/types/global.d.ts` com augmentations para cada flag.

**✅ RESOLVIDO em 24/06/2026:** As flags foram migradas para `sessionFlags.ts` com interface tipada (`SessionFlags`). Não há mais propriedades no `window`, portanto `global.d.ts` não é necessário.

### 13. `verbatimModuleSyntax` não respeitado

O `tsconfig.app.json` ativa `verbatimModuleSyntax`, mas vários arquivos importam tipos misturados com valores sem usar `import type`.

Exemplo em `storage.ts`:
```typescript
import type { MigrationData } from "../types/migration";
import type { ServicosData } from "../types/servicos";
```

Isso está correto, mas em muitos outros lugares não está.

### 14. `erasableSyntaxOnly` não respeitado

O `tsconfig` tem `erasableSyntaxOnly: true`, mas o TypeScript 6.0 é ainda mais rigoroso. `enum` e `namespace` não podem ser usados. Atualmente não há enums, mas qualquer adição futura quebrará.

---

## ⚡ Performance

### 15. DOM queries excessivas no polling

No ciclo de 500ms:
- `document.querySelectorAll('a[href*="/admin/servicos/internet/"]')` — várias vezes
- `document.querySelectorAll('a.ui-tabs-anchor')` — várias vezes
- `document.querySelectorAll('input')` — na limpeza da origem
- `Array.from(document.querySelectorAll(...))` — convertido toda vez

**Correção:** Cachear resultados com `WeakRef` e invalidar apenas quando a URL mudar.

### 16. `getTextDeep` percorre a árvore DOM inteira

`src/lib/domHelpers/textUtils.ts` percorre recursivamente todos os nós filhos, incluindo iframes. Chamado no polling de 500ms para detecção TL1.

**Correção:** Limitar a profundidade ou usar seções específicas do DOM.

### 17. Re-renderizações desnecessárias

O `useEffect` do polling em `useMigration.ts` depende de **30 variáveis**. Qualquer mudança em qualquer uma delas recria o intervalo inteiro.

**Correção:** Usar `useRef` para valores que não precisam re-criar o intervalo e `useCallback` estável para as funções chamadas.

---

## 📦 Duplicação de Código

### 18. Regex de CPF/CNPJ em 4+ lugares

- `src/lib/sgp/origem.ts:169` — coleta de documento
- `src/content/hooks/useMigrationAutomation.ts:391` — busca no destino
- `src/modules/migracao/MigrationContainer.tsx:259` — handleFinishAndGoToComodato

**Correção:** Criar `src/lib/cpfCnpj.ts` com funções auxiliares (`extractDocument`, `isValidCpf`, `isValidCnpj`, `cleanDocument`).

### 19. Lógica de "pular offline/migrado" repetida em ~5 lugares

- `useMigrationAutomation.ts:258-288` — handleStartMigration
- `useMigration.ts:361-399` — polling loop
- `useMigration.ts:467-498` — origem_servico_list
- `useMigration.ts:517-544` — origem_servico_list (exactMatch)
- `useMigration.ts:621-653` — origem_cliente

**Correção:** Extrair para `skipIfOfflineOrMigrated(data, queue, queueIndex)`.

### 20. `cleanName` e `normalizeStr` funções similares

- `cleanName` em `src/lib/sgp/origem.ts:9`
- `normalizeStr` em `src/lib/domHelpers/textUtils.ts:1`

Ambas fazem limpeza de texto mas com abordagens diferentes.

---

## 🧪 Testes & Validação

### 21. Zero testes

O projeto não possui testes unitários, de integração ou E2E. Para uma extensão que manipula dados críticos de clientes e realiza automações financeiras, isso é um risco alto.

### 22. Sem validação de schema no storage

```typescript
// storage.ts:64
return (result[getTabKey(tabId)] as MigrationData | undefined) || null;
```

Se o storage estiver corrompido (abortado no meio de um `set`), dados parciais serão carregados sem validação, podendo causar crashes ou migrações incorretas.

**Correção:** Usar Zod ou validação manual após leitura.

---

## 🎨 Estilo & Padrões

### 23. Comentários excessivos e desatualizados

O código tem comentários extensos (alguns em português, outros em inglês). Muitos estão desatualizados ou são verbosos demais. Ex:

```typescript
// SGP DESTINO (.53) — Tela: /admin/servicos/internet/<ID>/infodetail/
// | "destino_onu_list" // .53 /admin/network/onu/list/
// | "destino_auth_onu" // .53 /admin/network/olt/<ID>/auth/onu/
```

**✅ RESOLVIDO em 24/06/2026:** IPs hardcoded centralizados em `src/lib/constants.ts` (~22 ocorrências em 11 arquivos substituídas por `ORIGEM`/`DESTINO`). Removidos ~66 comentários óbvios/verbosos em `useComodato.ts` (39), `useMigration.ts` (25) e `useMigrationAutomation.ts` (2). Comentários de "por que" (business rules, Fiberhome delay, segurança) foram preservados.

### 24. Uso inconsistente de `console.log` vs `toast`

O projeto mistura logging para debug com notificações ao usuário. Alguns `console.log` são informativos, outros são apenas lixo (`void e` para ignorar erros).

**✅ RESOLVIDO em 24/06/2026:** Criado `src/lib/logger.ts` com 4 níveis (debug/info/warn/error) para padronizar logging interno, separando-o de notificações ao usuário (`toast`). Os 2 `void e` em `useMigration.ts` foram substituídos por `logger.warn(...)` com mensagens descritivas.

### 25. CSS com `!important` espalhado

`src/lib/toast.ts` usa `style.setProperty(..., "important")` em ~20 propriedades. Isso indica que o CSS do SGP está vazando para o shadow DOM ou o escopo não está correto.

**✅ RESOLVIDO em 24/06/2026:** `toast.ts` refatorado para usar CSS injetado via `<style>` com classes CSS (`.sgp-toast-error`, etc.) em vez de `style.setProperty("...", "important")`. Zero `setProperty` ou `!important` inline restantes. Os `!important` remanescentes em arquivos CSS (`sidebar-layout.css`, `buttons.css`, `utilities.css`) são intencionais para override de estilos do SGP em animações RGB e estados de botão, e não devem ser removidos.

---

## 📋 Checklist de Correções Prioritárias

| Prioridade | Item | Arquivo(s) | Esforço |
|------------|------|------------|---------|
| 🔴 P0 | Remover window pollution | useMigration.ts, useMigrationAutomation.ts | ✅ OK |
| 🔴 P0 | Restaurar window.confirm com finally | origem.ts | ✅ OK |
| 🔴 P0 | Parar broadcasting de dados sensíveis | background/index.ts | ✅ OK |
| 🔴 P0 | Extrair autoConfirm do polling 500ms | useMigration.ts | ✅ OK |
| 🔴 P0 | Usar textContent/innerText seguros (já ok) | toast.ts, origem.ts | ✅ OK |
| 🟡 P1 | Substituir polling 500ms por event-driven | useMigration.ts | ✅ OK |
| 🟡 P1 | Extrair autoConfirm do polling | useMigration.ts | M |
| 🟡 P1 | Criar validação de schema para storage | storage.ts, schemas.ts | ✅ OK |
| 🟡 P1 | Reduzir prop drilling com Context | MigrationContainer, MigrationModule | G |
| 🟡 P1 | Extrair regex CPF/CNPJ para lib | Vários arquivos | ✅ OK |
| 🔵 P2 | Quebrar useMigration.ts (~2k linhas) | useMigration.ts | G |
| 🔵 P2 | Tipar window properties | global.d.ts (criar) | ✅ OK |
| 🔵 P2 | Remover `as` type assertions inseguras | Geral + safeQuery.ts | ✅ OK |
| 🔵 P2 | Criar useGlobalQueue compartilhado | useMigrationQueue, useComodato + queueUtils.ts | ✅ OK |
| ⚪ P3 | Limpar comentários obsoletos + IPs hardcoded | Geral + constants.ts | ✅ OK |
| ⚪ P3 | Remover `!important` do toast | toast.ts | ✅ OK |
| ⚪ P3 | Padronizar console.log vs toast | logger.ts | ✅ OK |
| ⚪ P3 | Adicionar testes unitários | — | G |

**Legenda:** P = Pequeno (horas), M = Médio (dias), G = Grande (semanas)

---

*Revisão gerada por análise estática do código-fonte em 24/06/2026.*
