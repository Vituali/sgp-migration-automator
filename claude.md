# SGP Migration Automator

Extensão para Google Chrome desenvolvida com React e Vite para auxiliar na migração de clientes entre diferentes instâncias do sistema SGP.

## 🚀 Tecnologias

- **Framework**: React 19
- **Build Tool**: Vite + CRXJS
- **Linguagem**: TypeScript
- **Styling**: CSS Modules / Vanilla CSS

## 📂 Estrutura do Projeto

- `src/background/`: Service worker da extensão.
- `src/content/`: Scripts injetados nas páginas do SGP.
  - `Sidebar.tsx`: Componente principal da interface lateral.
- `src/lib/`: Lógica de negócio e utilitários.
  - `sgp.ts`: Funções para interagir com o DOM do SGP (coleta e preenchimento de dados).
  - `detect.ts`: Identificação de qual tela do SGP o usuário está visualizando.
  - `storage.ts`: Persistência dos dados de migração entre abas e recarregamentos.
- `src/types/`: Definições de interfaces TypeScript.

## 🔄 Fluxo de Migração

1. **Coleta (.35)**: Coleta dados do serviço e login no servidor de origem.
2. **Ações Manuais**: O usuário altera o status do contrato e o login no servidor de origem.
3. **Edição ONU**: A extensão coleta dados técnicos da ONU (Serial, VLAN, WiFi).
4. **Descadastro**: Remove o registro da ONU na OLT de origem.
5. **Provisionamento (.53)**: Auto-preenche os dados no servidor de destino para ativação da ONU.
6. **TL1 (Alcatel)**: Envia comandos de provisionamento via TL1 se necessário.

## 🛠️ Comandos Úteis

- `npm run dev`: Inicia o desenvolvimento com HMR.
- `npm run build`: Gera o build de produção na pasta `dist/`.

## 📝 Notas de Desenvolvimento

- A extensão utiliza o `storage.local` do Chrome para manter o estado da migração, pois o fluxo envolve navegação entre diferentes URLs e servidores.
- Os seletores do DOM estão centralizados em `src/lib/selectors.ts` para facilitar a manutenção caso o SGP mude sua estrutura.
