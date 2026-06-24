# 🤝 Guia de Contribuição

## Convenções de Código

### Estrutura de Arquivos

- **Sempre** manter arquivos entre 100-400 linhas
- Arquivos >500 linhas DEVEM ser refatorados
- Um arquivo = uma responsabilidade

### Nomenclatura

- **Arquivos**: `camelCase.ts` ou `PascalCase.tsx`
- **Componentes**: `export const ComponentName = (...) => { ... }` (nomeado, sem default)
- **Hooks**: `useCamelCase.ts`
- **Funções**: `camelCase()`
- **Tipos/Interfaces**: `PascalCase`

### Imports

```typescript
// Sempre nomeados, sem default
import { storage } from "../../lib/storage";
import { sgp } from "../../lib/sgp";
import { MigrationData } from "../../types/migration";

// Para hooks
import { useMigration } from "./hooks/useMigration";
```

### CSS

- Nunca usar `!important`
- Usar variáveis CSS de `src/styles/tokens.css`
- Classes com prefixo `sgp-`
- Estilos específicos vão em `src/styles/components/`nos arquivos apropriados

## Adicionando Nova Funcionalidade

### 1️⃣ Tipos

Defina as interfaces em `src/types/`:

```typescript
// src/types/seuModulo.ts
export interface NovaFeatureData { ... }
```

### 2️⃣ Lógica SGP

Adicione funções DOM em `src/lib/sgp/` ou `src/lib/domHelpers/`:

```typescript
// src/lib/sgp/seuModulo.ts
export async function novaAcao(param: string) { ... }
```

### 3️⃣ Handlers

Crie/atualize hooks em `src/content/hooks/` ou `src/modules/seuModulo/hooks/`:

```typescript
export function useNovaFeature(...) {
  // Estado + chamadas para sgp.* e storage.*
  return { ... };
}
```

### 4️⃣ Componentes

Crie componentes em `src/modules/seuModulo/components/`:

```typescript
export const NovoComponente: React.FC<Props> = ({ ... }) => {
  return <div className="sgp-card">...</div>;
};
```

### 5️⃣ Registro

Adicione no barrel export (`index.ts`) e na Sidebar/MigrationModule conforme necessário.

### 6️⃣ Seletores

Sempre em `src/lib/selectors.ts`:

```typescript
export const SELECTORS = {
  ...existing,
  novaTela: {
    campo1: "#id_campo1",
    btnAcao: "a[href*='/acao/']",
  },
};
```

## Adicionando Novo Step de Migração

1. `src/types/migration.ts` → Adicione em `StepId`
2. `src/modules/migracao/utils/stepConfig.ts` → Adicione no array `buildSteps()`
3. `src/modules/migracao/hooks/screenHandlers/` → Crie ou edite o screen handler correspondente à tela onde a automação ocorre.
4. `src/content/hooks/useMigrationAutomation.ts` → Adicione handler se necessário.
5. Teste: `npm run build`

## Debug

### Logs

A extensão usa `console.log()` prefixado:

- `[SGP]` — Ações de automação SGP
- `[Sidebar]` — Ações da interface
- `[AutoConfirm]` — Ações de confirmação automática
- `[SIMULAÇÃO]` — Modo simulação ativo

### Modos de Operação

- **Master OFF**: `isMasterEnabled = false` → bloqueia TODOS os cliques
- **Modo Simulação**: Destaca elementos em vez de clicar
- **Modo Manual**: Preenche formulários mas não submete

## Verificações Obrigatórias

Antes de commitar, executar:

```bash
npm run format    # Prettier
npm run lint      # ESLint
npm run build     # TypeScript + Vite
```

Zero erros obrigatório. Warnings de `react-hooks/exhaustive-deps` devem ser resolvidos se forem novos.

## Regras de Segurança

1. Nunca armazenar senhas/tokens em `chrome.storage`
2. Toda manipulação DOM deve prever elemento ausente (`|| ""`)
3. Usar `clickOrSimulate()` para cliques, nunca `el.click()` direto
4. Validar aba correta com `isCorrectTab()` antes de ações destrutivas
5. Usar `storage.*` em vez de `chrome.storage.local` diretamente
