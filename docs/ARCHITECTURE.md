# 🏗️ Arquitetura do Projeto

## Visão Geral

**Nexus SGP** é uma extensão Chrome que automatiza a migração de clientes entre instâncias do SGP (.35 → .53). A arquitetura segue uma separação clara entre **camadas**:

```
src/
├── content/          # Interface do usuário (React 19)
│   ├── Sidebar.tsx   # Componente raiz da sidebar flutuante
│   ├── components/   # Componentes React reutilizáveis
│   │   ├── settings/ # Componentes de configuração (quebrados por categoria)
│   │   └── ...
│   └── hooks/        # Hooks personalizados
│       ├── useMigrationAutomation.ts  # Handlers de automação
│       ├── useMigrationQueue.ts       # Gerenciamento de fila
│       ├── useSidebarSettings.ts      # Configurações da UI
│       └── useDeveloperMode.ts        # Modo desenvolvedor
├── lib/              # Camada de núcleo (DOM, Storage, SGP)
│   ├── sgp/          # Automação de baixo nível do SGP
│   │   ├── origem.ts    # Ações no servidor .35
│   │   ├── destino.ts   # Ações no servidor .53
│   │   ├── search.ts    # Busca de clientes
│   │   ├── comodato.ts  # Verificação de comodatos
│   │   ├── clickUtils.ts # Cliques com bypass de CSP
│   │   └── waitFor.ts   # Polling de elementos DOM
│   ├── domHelpers/    # Utilitários DOM
│   │   ├── serviceStatus.ts  # Detecção online/offline/migrated
│   │   ├── contractLink.ts   # Localização de links de contrato
│   │   ├── tabValidator.ts   # Validação de aba correta
│   │   └── textUtils.ts      # Normalização de texto
│   ├── detect.ts      # Roteamento por URL
│   ├── selectors.ts   # Seletores CSS/XPath centralizados
│   ├── storage.ts     # Abstração chrome.storage
│   └── toast.ts       # Sistema de notificações
├── modules/           # Módulos de funcionalidade
│   ├── migracao/      # Módulo de Migração
│   │   ├── automation/    # Utilitários de automação pura
│   │   ├── components/    # Componentes de UI extraídos
│   │   ├── hooks/         # Hooks do módulo
│   │   └── utils/         # Configuração de steps
│   ├── comodato/      # Módulo de Comodato
│   │   ├── automation/    # Utilitários de busca/verificação
│   │   ├── components/    # Componentes de UI
│   │   └── hooks/         # Hooks do módulo
│   └── servicos/      # Módulo de Serviços
├── types/             # Tipos TypeScript compartilhados
├── background/        # Service Worker da extensão
└── styles/            # Estilos CSS organizados
    ├── components/    # Estilos quebrados por componente
    ├── tokens.css     # Variáveis CSS (design tokens)
    ├── animations.css # Keyframes
    └── utilities.css  # Classes utilitárias
```

## Princípios Arquiteturais

### 1. Separação por Camadas
- **`lib/`** → NUNCA importa React. Apenas DOM API, Chrome API, TypeScript puro.
- **`content/hooks/`** → Orquestra estado + chama `lib/`. Pode importar React.
- **`content/components/`** → Apenas renderização. Recebe props, chama handlers.
- **`modules/`** → Agrupa por funcionalidade (migracao, comodato, servicos).

### 2. Arquivos Pequenos (300-400 linhas)
Cada arquivo deve focar em UMA responsabilidade. Arquivos grandes (>500 linhas) devem ser quebrados.

### 3. Exportações Nomeadas
Preferir `export const Component` em vez de `export default Component`. Evita ambiguidade em imports.

### 4. Pure Functions para Automação
Toda lógica de DOM em `automation/` deve ser **pura** (sem React hooks, sem estado). Recebe dependências como parâmetros.

### 5. Seletores Centralizados
Todos os seletores CSS/XPath ficam em `src/lib/selectors.ts`. NUNCA espalhar seletores pelo código.

## Fluxo de Dados

```
Usuário → Sidebar.tsx → MigrationModule.tsx
                            ↓
                    useMigration() ← hook
                            ↓
                    useMigrationAutomation() ← handlers
                            ↓
                    sgp.*() ← DOM manipulation
                            ↓
                    storage.*() ← persistência
```
