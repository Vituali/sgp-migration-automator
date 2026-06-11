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

1.  **Coleta (Origem .35)**: Coleta automática de dados do serviço, login e contrato. Agora com suporte a busca via URL (`?ext_search_login=`).
2.  **Preparação**: Cancelamento do contrato e alteração do login (adição de sufixo "1") de forma automatizada.
3.  **Gestão de ONU**: Coleta de dados técnicos (PON, Serial, VLAN, WiFi) e descadastro (Deauth) na OLT de origem. Implementado delay de segurança de **400ms** para estabilidade em equipamentos Fiberhome.
4.  **Ativação (Destino .53)**: Localização automática do cliente (via CPF/CNPJ ou Login), ativação e provisionamento da ONU.
5.  **Conclusão**: Monitoramento de sinal (Vigia Online) e fechamento automático da aba após o sucesso.

## 🛡️ Princípios de Segurança e Estabilidade

- **Validação de Identidade**: A extensão compara nomes e logins para garantir que ações não sejam executadas na conta errada.
- **Preenchimento Assistido**: Diferença de status visual entre passos concluídos e em andamento.
- **Fiberhome Request Patch**: Mandatory delay antes de ações de escrita para prevenir erros de sincronismo no SGP.

## ✨ UI/UX e Personalização

- **Gamer RGB Razer Edition**: Animação de título suave e vibrante para o modo automático, focada em performance e estética premium.
- **Data Preview Inteligente**: Visualização de dados obrigatória em etapas críticas (Coleta/Cadastro) e opcional via menu de configurações nas demais abas.
- **Alerta de OLT**: Detecção automática de OLTs específicas (ex: Nokia Alto) com avisos de segurança.

## 🚀 Como Iniciar

1.  Clone o repositório.
2.  `npm install`
3.  `npm run dev` (Inicia o modo de desenvolvimento com hot-reload)
4.  No Chrome, vá em `chrome://extensions`, ative o "Modo do desenvolvedor" e carregue a pasta `dist`.

## 📜 Diretrizes de Desenvolvimento (Para IAs e Devs)

Para manter a saúde e consistência da base de código, sempre siga estas regras:

- **Verificação Obrigatória**: Antes de concluir qualquer tarefa, certifique-se de que `npm run format`, `npm run lint` e `npm run build` passem com sucesso sem nenhum erro.
- **Exportações Limpas (Pendência Futura)**: Evite a duplicidade de exportações (exportação nomeada + `export default`). Prefira exportações nomeadas (`export const Component = ...`) e elimine exportações default. Ajuste as reexportações em `index.ts` de forma correspondente.
- **Segurança contra Nulos no DOM**: Toda manipulação ou leitura do DOM através de seletores deve prever a ausência do elemento. Use fallbacks de string vazia (`|| ""`) ou checagens condicionais.
- **Persistência Centralizada**: Use sempre a abstração `storage` em `src/lib/storage.ts` para leitura e gravação de dados em vez de chamar diretamente a API `chrome.storage.local`.

---
*Este documento serve como guia de contexto para assistentes de IA e novos desenvolvedores no projeto.*

