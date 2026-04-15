# 🚀 SGP Migration Automator

**SGP Migration Automator** é uma extensão avançada para Google Chrome projetada para automatizar e otimizar o fluxo de migração de clientes entre diferentes instâncias do sistema SGP (Sistema de Gestão de Provedores), especificamente da instância `.35` (Origem) para a `.53` (Destino).

## 🛠️ Stack Tecnológica

- **Frontend**: [React 19](https://react.dev/)
- **Build System**: [Vite](https://vitejs.dev/) + [@crxjs/vite-plugin](https://crxjs.dev/)
- **Linguagem**: [TypeScript](https://www.typescriptlang.org/)
- **Gestão de Estado**: Custom Hooks + `chrome.storage.local`
- **Estilização**: Vanilla CSS + CSS Modules para isolamento

## 📂 Arquitetura do Projeto

### `src/content/` (Coração da Interface)
- **`Sidebar.tsx`**: Interface flutuante que guia o usuário por todas as etapas. Gerencia a lógica de estados complexos e transições entre páginas.
- **`sidebar.css`**: Estilização única, garantindo que a interface da extensão seja distinguível e moderna.
- **`components/`**: Componentes React reutilizáveis para a Sidebar (ex: `StepList`, `ActionButtons`).

### `src/lib/` (Núcleo de Automação)
- **`sgp.ts`**: Funções de baixo nível para automação (scraping de dados, preenchimento de formulários, cliques em botões AJAX).
- **`detect.ts`**: Lógica de roteamento da extensão. Detecta em qual página do SGP o usuário está baseado na URL e elementos do DOM.
- **`selectors.ts`**: Centralização de seletores CSS e XPath para facilitar a manutenção contra mudanças no sistema SGP.
- **`storage.ts`**: Abstração do `chrome.storage` para persistência robusta do `MigrationData`.
- **`waitFor.ts`**: Utilitários para aguardar elementos e condições assíncronas no DOM.

### `src/types/`
- **`migration.ts`**: Define o `MigrationData`, `MigrationStatus` e `StepId`. Essencial para manter a integridade dos dados durante todo o processo.

## 🔄 Fluxo de Trabalho (Workflow)

A migração é dividida em etapas sequenciais para garantir segurança e integridade:

1.  **Coleta (Origem .35)**: Coleta dados do serviço, login e contrato original.
2.  **Preparação**: Alteração manual/semi-automática do status do contrato e login.
3.  **Gestão de ONU**: Coleta de dados técnicos (PON, Serial, VLAN, WiFi) e descadastro (Deauth) na OLT de origem.
4.  **Ativação (Destino .53)**: Localização do cliente no novo servidor, ativação de contrato e provisionamento automático da ONU com os dados coletados.
5.  **Provisionamento TL1**: Execução de comandos técnicos via TL1 se aplicável (ex: Alcatel/Nokia).

## 🛡️ Princípios de Segurança

- **Validação de ID**: A extensão valida o ID do serviço/contrato para evitar ações em abas erradas.
- **Isolamento de Estado**: Cada migração é vinculada a IDs específicos no storage local.
- **Interferência Mínima**: A automação espera pelo carregamento de elementos AJAX antes de interagir.

## 🚀 Como Iniciar

1.  Clone o repositório.
2.  `npm install`
3.  `npm run dev` (Inicia o modo de desenvolvimento com hot-reload)
4.  No Chrome, vá em `chrome://extensions`, ative o "Modo do desenvolvedor" e carregue a pasta `dist`.

---
*Este documento serve como guia de contexto para assistentes de IA e novos desenvolvedores no projeto.*
