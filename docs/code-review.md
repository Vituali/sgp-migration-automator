# 🔍 Revisão de Código — SGP Migration Automator

> _Skills aplicadas: **Code Review & Security**, **Code Simplifier**, **Chrome Extension MV3** e **Chrome Extension & Message Typing**._
>
> _Itens já concluídos foram arquivados em [reparos-concluidos.md](file:///c:/Users/Dell/Documents/GitHub/extensao-migracao/docs/reparos-concluidos.md)._

---

## 📋 Checklist de Tarefas Pendentes

| Prioridade | Item | Componente / Arquivo(s) | Esforço |
| ---------- | ---- | ----------------------- | ------- |
| ✅ DONE | ~~Tipagem forte para mensagens do runtime Chrome~~ | `src/types/messages.ts` criado, todos os call sites atualizados | — |
| 🔴 P0 | **Validação do token no `inject.js` (eventos DOM)** | `inject.js`, `clickUtils.ts` | P |
| 🟡 P1 | **Discriminating union para `onMessage` do background** | `background/index.ts` | P |
| 🟡 P1 | Reduzir prop drilling usando React Context | `MigrationContainer` / `Sidebar` | G |
| 🔵 P2 | Quebrar `useComodato.ts` em handlers menores | `useComodato.ts` | G |
| 🔵 P2 | `ServicosModule.tsx` com 723 linhas — ultrapassou limite | `ServicosModule.tsx` | M |
| 🔵 P2 | `MigrationModule.tsx` com 747 linhas — ultrapassou limite | `MigrationModule.tsx` | M |
| 🔵 P2 | Funções de fallback inline chamam `findAllContractIds()` 3x | `ServicosModule.tsx` | P |
| ⚪ P3 | Unificar `cleanName` e `normalizeStr` | `origem.ts`, `textUtils.ts` | P |
| ⚪ P3 | Limitar profundidade recursiva de `getTextDeep` | `textUtils.ts` | P |
| ⚪ P3 | Cachear DOM queries frequentes via `WeakRef` | `useMigration.ts` | P |
| ⚪ P3 | Extrair lógica de "pular offline/migrado" da fila | Vários arquivos | P |
| ⚪ P3 | Adicionar Testes Unitários e de Integração | — | G |

_Legenda de Esforço: P = Pequeno (horas), M = Médio (dias), G = Grande (semanas)_

---

## ~~1.~~ ✅ Tipagem Forte para Mensagens do Runtime Chrome — CONCLUÍDO

> **Skill:** Chrome Extension & Message Typing (Matt Pocock)

### O que foi implementado

1. **Criado [`src/types/messages.ts`](file:///c:/Users/Dell/Documents/GitHub/extensao-migracao/src/types/messages.ts)** com discriminating unions completas:
   - `BackgroundRequest` — cobre os 7 tipos de mensagem (`PING`, `GET_TAB_ID`, `OPEN_TAB`, `CLOSE_TAB`, `FETCH_AUTOCOMPLETE`, `FETCH_TEXT`, `COUNT_ACTIVE_TABS`)
   - `BackgroundResponse` — cobre todas as formas de resposta
   - O campo `data` no `OPEN_TAB` foi tipado como `MigrationData` (não `unknown`) para máxima segurança

2. **`background/index.ts`** atualizado:
   - Listener tipado com `message: BackgroundRequest` e `sendResponse: (r: BackgroundResponse) => void`
   - Cast inline anônimo de 7 campos substituído por `MigrationData | undefined`
   - Casts de `newVal`/`oldVal` no `storage.onChanged` substituídos por `Pick<MigrationData, "status" | "searchContractId">`

3. **Todos os 10 call sites** nos content scripts atualizados com `chrome.runtime.sendMessage<BackgroundRequest, BackgroundResponse>(...)`:
   - `storage.ts`, `Sidebar.tsx`, `useMigrationAutomation.ts`, `MigrationContainer.tsx`
   - `useComodato.ts`, `useServicos.ts`, `WorkPace.tsx`, `search.ts`, `comodato.ts`

### Correções adicionais aplicadas durante verificação

- ⚠️ **Bug de import corrigido:** `messages.ts` importava `MigrationData` via `"../types/migration"` (path circular — o arquivo já está dentro de `src/types/`). Corrigido para `"./migration"`.
- **`tsc --noEmit` passou sem erros** após as correções.

---

## 2. 🔴 Segurança: Validação do Token no `inject.js` (P)

> **Skill:** Code Review & Security — Secure Window Message Passing

### Problema

O token de sessão já é gerado via `crypto.randomUUID()` em [`sessionFlags.ts`](file:///c:/Users/Dell/Documents/GitHub/extensao-migracao/src/lib/sessionFlags.ts), injetado no `documentElement.dataset.sgpToken`, e enviado no `detail` dos eventos customizados (`SGP_CLICK_ELEMENT`, `SGP_SELECT2_SET_VALUE`).

**Porém, o `inject.js` não valida o token antes de executar a ação.** Qualquer script na página pode disparar `SGP_CLICK_ELEMENT` com qualquer seletor e forçar cliques arbitrários.

### Solução Planejada

No `inject.js`, ler o token do `documentElement` e validar antes de executar:

```javascript
// inject.js — validação obrigatória antes de qualquer ação
const storedToken = document.documentElement.dataset.sgpToken;

window.addEventListener("SGP_CLICK_ELEMENT", (event) => {
  const { selector, sgpToken } = event.detail;
  if (!storedToken || sgpToken !== storedToken) {
    console.warn("[inject] Token inválido. Evento bloqueado.");
    return;
  }
  const el = document.querySelector(selector);
  if (el) el.click();
});
```

> Aplicar o mesmo padrão nos listeners de `SGP_SELECT2_SET_VALUE` e `SGP_SELECT2_SET_BY_TEXT`.

---

## 3. 🟡 Dispatcher de Mensagens com Discriminating Union (P)

> **Skill:** Chrome Extension & Message Typing + Code Simplifier — Guard Clauses

### Problema

O listener em [`background/index.ts`](file:///c:/Users/Dell/Documents/GitHub/extensao-migracao/src/background/index.ts) usa uma cadeia de 7+ `if/else if` (~130 linhas). Isso dificulta extensibilidade e cria aninhamento desnecessário.

```typescript
// ❌ ATUAL — cadeia if/else de 7 ramos
if (message.type === "PING") { ... }
else if (message.type === "GET_TAB_ID") { ... }
else if (message.type === "OPEN_TAB" && message.url) { ... }
// ...
```

### Solução Planejada

Extrair cada caso para uma função handler separada e usar um objeto de dispatch:

```typescript
// ✅ PREFERÍVEL — dispatcher por tipo com guard clauses internas
type Handler = (msg: BackgroundRequest, sender: chrome.runtime.MessageSender,
  respond: (r: BackgroundResponse) => void) => void;

const handlers: Record<BackgroundRequest["type"], Handler> = {
  PING: (_, __, respond) => respond({ status: "PONG" }),
  GET_TAB_ID: handleGetTabId,
  OPEN_TAB: handleOpenTab,
  // ...
};

chrome.runtime.onMessage.addListener((message: BackgroundRequest, sender, sendResponse) => {
  const handler = handlers[message.type];
  if (!handler) return;
  handler(message, sender, sendResponse);
  return true;
});
```

---

## 4. 🟡 Arquitetura: Reduzir Prop Drilling com Context (G)

> **Skill:** Code Review & Security — Component Size Limit

### Problema

[`Sidebar.tsx`](file:///c:/Users/Dell/Documents/GitHub/extensao-migracao/src/content/Sidebar.tsx) passa manualmente mais de 25 props para `MigrationContainer`, que repassa para `MigrationModule`. A interface `MigrationContainerProps` tem 28 campos declarados — um sinal claro de prop drilling excessivo.

### Solução Planejada

Criar um `MigrationContext` com hook tipado:

```typescript
// src/modules/migracao/context/MigrationContext.tsx
interface MigrationContextValue {
  data: MigrationData;
  updateData: (updates: Partial<MigrationData>) => Promise<MigrationData>;
  isProcessing: React.MutableRefObject<boolean>;
  settings: UseSidebarSettings;
  queue: QueueState;
}

export const MigrationContext = React.createContext<MigrationContextValue | null>(null);

export function useMigrationContext(): MigrationContextValue {
  const ctx = React.useContext(MigrationContext);
  if (!ctx) throw new Error("useMigrationContext must be used within MigrationProvider");
  return ctx;
}
```

---

## 5. 🔵 Modularizar Componentes com +300 Linhas (M)

> **Skill:** Code Review & Security — Component Size Limit

### Problema

Dois componentes ultrapassam o limite máximo de 300 linhas:

| Arquivo | Linhas | Status |
|---|---|---|
| [`ServicosModule.tsx`](file:///c:/Users/Dell/Documents/GitHub/extensao-migracao/src/modules/servicos/ServicosModule.tsx) | **723** | ❌ Excede limite |
| [`MigrationModule.tsx`](file:///c:/Users/Dell/Documents/GitHub/extensao-migracao/src/modules/migracao/MigrationModule.tsx) | **747** | ❌ Excede limite |

### Solução Planejada

**`ServicosModule.tsx`** — Extrair em:
- `ServicosForm.tsx` — Seleção de serviços, contrato e plano
- `ServicosStatus.tsx` — Painel de status/progresso
- `ServicosActions.tsx` — Botões de ação (Iniciar, Pausar, Reset)
- Hook: `useServicosForm.ts` — Lógica de derivação de `contractId` e `internetServiceId`

**`MigrationModule.tsx`** — Extrair em:
- `MigrationStepPanel.tsx` — Painel de etapas
- `MigrationQueuePanel.tsx` — Painel da fila
- `MigrationActions.tsx` — Botões de coleta, cancel, etc.

---

## 6. 🔵 Funções de Fallback Inline — `findAllContractIds()` Chamado 3× (P)

> **Skill:** Code Simplifier — Function Extraction + Minimizing Local State

### Problema

Em [`ServicosModule.tsx`](file:///c:/Users/Dell/Documents/GitHub/extensao-migracao/src/modules/servicos/ServicosModule.tsx), `findAllContractIds()` é chamado três vezes separadas nos inicializadores de `useState`:

```typescript
// ❌ ATUAL — DOM traversal disparado 3× na montagem
const [detectedContractIds] = useState<string[]>(() => findAllContractIds());
const [selectedContractId, setSelectedContractId] = useState(() => {
  const ids = findAllContractIds(); // 2ª chamada
  return ids.length > 0 ? ids[0] : "";
});
const [isManualInput, setIsManualInput] = useState(() => {
  const ids = findAllContractIds(); // 3ª chamada
  return ids.length === 0;
});
```

### Solução Planejada

Calcular uma vez e derivar os outros estados a partir do primeiro:

```typescript
// ✅ PREFERÍVEL — uma única chamada DOM
const [detectedContractIds] = useState<string[]>(() => findAllContractIds());
const [selectedContractId, setSelectedContractId] = useState(
  () => detectedContractIds[0] ?? ""
);
const [isManualInput, setIsManualInput] = useState(
  () => detectedContractIds.length === 0
);
```

---

## 7. ⚪ Unificar `cleanName` e `normalizeStr` (P)

> **Skill:** Code Simplifier — Function Extraction

### Problema

Existem duas funções de normalização com objetivos sobrepostos:
- `cleanName()` em [`origem.ts`](file:///c:/Users/Dell/Documents/GitHub/extensao-migracao/src/lib/sgp/origem.ts) — remove lixo textual do DOM (local, não exportada)
- `normalizeStr()` em [`textUtils.ts`](file:///c:/Users/Dell/Documents/GitHub/extensao-migracao/src/lib/domHelpers/textUtils.ts) — normaliza para minúsculo sem acentos (exportada)

`cleanName` termina com `name.trim()`, mas poderia reutilizar `normalizeStr` e eliminar código duplicado.

### Solução Planejada

Mover `cleanName` para `textUtils.ts`, exportá-la, e chamar `normalizeStr` internamente:

```typescript
// textUtils.ts — única fonte de verdade para limpeza de strings
export const cleanName = (raw: string): string => {
  if (!raw) return "";
  let name = raw;
  name = name.replace(/Cliente\s*(ID)?[:]?\s*\d+\s*[:]?\s*/i, "");
  // ... demais replaces ...
  return normalizeStr(name); // reutiliza normalizeStr ao final
};
```

---

## 8. ⚪ Limitar Profundidade Recursiva de `getTextDeep` (P)

> **Skill:** Code Review & Security — Memory Management

### Problema

[`getTextDeep`](file:///c:/Users/Dell/Documents/GitHub/extensao-migracao/src/lib/domHelpers/textUtils.ts) recursiona por toda a árvore DOM sem limite, incluindo Shadow DOM. Em páginas complexas, isso pode causar stack overflow ou alto consumo de CPU.

```typescript
// ❌ ATUAL — recursão ilimitada
for (const child of Array.from(root.childNodes)) {
  text += " " + getTextDeep(child); // sem limite de profundidade
}
```

### Solução Planejada

Adicionar parâmetro `depth` com limite padrão de 10:

```typescript
export const getTextDeep = (root: Node, depth = 10): string => {
  if (depth <= 0) return "";
  if (root.nodeType === Node.TEXT_NODE) return root.textContent || "";
  if (root.nodeType === Node.ELEMENT_NODE) {
    const el = root as HTMLElement;
    if (el.tagName === "SCRIPT" || el.tagName === "STYLE") return "";
    let text = " " + (el.innerText || "") + " " + ((el as HTMLInputElement).value || "");
    if (el.shadowRoot) text += " " + getTextDeep(el.shadowRoot, depth - 1);
    for (const child of Array.from(root.childNodes)) {
      text += " " + getTextDeep(child, depth - 1);
    }
    return text;
  }
  return "";
};
```

---

## 9. ⚪ Cachear DOM Queries no Heartbeat (P)

> **Skill:** Code Review & Security — Memory Management

### Problema

O hook `useMigration.ts` re-executa queries DOM a cada disparo do observer/heartbeat (fallback de 1s), mesmo quando o elemento não muda entre ciclos.

### Solução Planejada

Usar `WeakRef` para cachear referências e invalidar apenas em mudanças de URL:

```typescript
let cachedRootRef: WeakRef<HTMLElement> | null = null;
let cachedUrl = "";

function getRoot(): HTMLElement | null {
  if (window.location.href !== cachedUrl) {
    cachedRootRef = null;
    cachedUrl = window.location.href;
  }
  const cached = cachedRootRef?.deref();
  if (cached) return cached;
  const el = document.querySelector<HTMLElement>("#sgp-migration-ext-root");
  if (el) cachedRootRef = new WeakRef(el);
  return el ?? null;
}
```

---

## 10. ⚪ Extrair Lógica de "Pular Offline/Migrado" da Fila (P)

> **Skill:** Code Simplifier — Guard Clauses & Early Exits

### Problema

A verificação de contratos a serem ignorados na fila (offline, já migrado, status `concluido full`) está espalhada inline em múltiplos pontos, violando o princípio DRY.

### Solução Planejada

Criar um helper puro em `src/lib/queueUtils.ts`:

```typescript
export function shouldSkipQueueItem(
  contractId: string,
  statuses: Record<string, string>,
  history: MigrationHistoryItem[]
): { skip: boolean; reason: string } {
  if (statuses[contractId] === "concluido full")
    return { skip: true, reason: "already migrated" };
  if (history.some((h) => h.login === contractId))
    return { skip: true, reason: "in history" };
  return { skip: false, reason: "" };
}
```

---

## 11. ⚪ Adicionar Testes Unitários e de Integração (G)

### Problema

O projeto não possui cobertura de testes automatizados. Funções críticas como `cleanName`, `normalizeStr`, `getTextDeep`, `validateSessionToken`, e os schemas Zod do storage não têm garantias de regressão.

### Solução Planejada

Configurar **Vitest** (compatível com o setup Vite existente):

```bash
npm install -D vitest @vitest/ui jsdom
```

Cobertura inicial recomendada:
- `src/lib/domHelpers/textUtils.ts` — `normalizeStr`, `cleanName`, `getTextDeep`
- `src/lib/cpfCnpj.ts` — `extractDocument`, `cleanDocument`
- `src/lib/sessionFlags.ts` — `validateSessionToken`, `ensureSessionToken`
- `src/lib/queueUtils.ts` — `shouldSkipQueueItem`
- `src/lib/schemas.ts` — validação dos schemas Zod com dados corrompidos

---

_Última atualização: 2026-06-24 — Revisão aplicando as skills: Code Review & Security, Code Simplifier, Chrome Extension MV3 e Chrome Extension & Message Typing._
