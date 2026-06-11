# 🛠️ Plano de Refatoração e Componentização (Auditoria do Código)

Este documento descreve as diretrizes e o planejamento para limpar a **Sidebar.tsx** (removendo a lógica de negócio e mantendo apenas a interface de layout) e otimizar os outros **arquivos grandes (de 2 a 9 da lista de 300+ linhas)**.

---

## 🛰️ 1. Refatoração da Sidebar.tsx (3237 linhas)

### Diagnóstico
Atualmente, o `Sidebar.tsx` atua como o ponto de entrada da interface, mas acumula quase toda a lógica do fluxo de migração:
- Estados como `hasSignal`, `provisionCountdown`, `isNavigatingToTl1`, `refreshCountdown`, `isLinkedContractDetected`.
- O loop recursivo (`setInterval` de 500ms) que monitora telas e dispara passos específicos da migração.
- A Sidebar deveria ser apenas um invólucro (Shell) agnóstico que renderiza o cabeçalho, detecta o módulo ativo (`menu`, `migration`, `comodato`, `servicos`) e delega toda a lógica de negócio para os respectivos subcomponentes.

### Ações Propostas
1. **Criar o Hook `useMigration`**: Mover todos os estados de migração e o loop de monitoramento de 500ms de `Sidebar.tsx` para um hook centralizado sob `src/modules/migracao/hooks/useMigration.ts`.
2. **Desacoplar a Interface**: O `Sidebar.tsx` deve renderizar apenas:
   - Os controles globais (minimizar, alterar modo de trabalho, opacidade).
   - O módulo ativo (`<MigrationModule />`, `<ComodatoModule />` ou `<ServicosModule />`).
3. **Mover as Props**: Encapsular as props de controle do lote e automação para dentro do `MigrationModule` para que a Sidebar não precise conhecer os detalhes dessas variáveis.

---

## 🛠️ 2. Auditoria e Refatoração dos Demais Arquivos (>300 Linhas)

Aqui está a análise técnica e o planejamento para os arquivos de **2 a 9** da lista de maiores arquivos da extensão:

### 2. [sgp.ts](file:///c:/Users/Dell/Documents/GitHub/extensao-migracao/src/lib/sgp.ts) (1398 linhas)
* **O que faz:** Concentra todas as ações e consultas ao DOM do SGP (coleta de dados, cancelamentos, descadastros, TL1, etc.).
* **Como refatorar:**
  - Dividir o arquivo em três sub-serviços menores:
    - `sgp.origem.ts`: Ações exclusivas no SGP `.35` (cancelar contrato, alterar login, ler dados de ONU).
    - `sgp.destino.ts`: Ações exclusivas no SGP `.53` (ativar cliente, preencher termo de comodato, provisionamento).
    - `sgp.helpers.ts`: Funções utilitárias de DOM genéricas (como cliques e esperas).

### 3. [MigrationModule.tsx](file:///c:/Users/Dell/Documents/GitHub/extensao-migracao/src/modules/migracao/MigrationModule.tsx) (1345 linhas)
* **O que faz:** Renderiza todo o painel lateral de passos e botões de ação do fluxo de migração.
* **Como refatorar:**
  - Extrair os botões de ações em componentes menores:
    - `<MigrationActionOrigem />`: Ações executadas na origem (Cancelar, Trocar Login, Deauth).
    - `<MigrationActionDestino />`: Ações executadas no destino (Ativar, IP Fixo, Provisionar, TL1).
    - `<MigrationVigiaPanel />`: Painel de Vigia Online e finalização.
  - Isso reduzirá o arquivo principal para menos de 400 linhas.

### 4. [useComodato.ts](file:///c:/Users/Dell/Documents/GitHub/extensao-migracao/src/modules/comodato/hooks/useComodato.ts) (974 linhas)
* **O que faz:** Gerencia o estado e as promessas de automação do comodato.
* **Como refatorar:**
  - Separar a busca e parseamento de histórico (`handleFindSuggestion`) em um helper utilitário separado.
  - Criar hooks menores dedicados a etapas individuais do comodato, como `useComodatoStock` (coleta de serial do estoque) e `useComodatoForm` (interação com os formulários do SGP).

### 5. [useMigrationAutomation.ts](file:///c:/Users/Dell/Documents/GitHub/extensao-migracao/src/content/hooks/useMigrationAutomation.ts) (724 linhas)
* **O que faz:** Hook com as funções de disparos de automação na DOM.
* **Como refatorar:**
  - Mover as ações individuais (como `handleCancel`, `handleChangeLogin`, `handleDeauth`) para arquivos separados ou hooks encapsulados por etapa, ex: `useOrigemAutomation.ts` e `useDestinoAutomation.ts`.

### 6. [ServicosModule.tsx](file:///c:/Users/Dell/Documents/GitHub/extensao-migracao/src/modules/servicos/ServicosModule.tsx) (464 linhas)
* **O que faz:** Interface de seleção de serviços digitais e ativação em lote.
* **Como refatorar:**
  - Extrair o painel de presets rápidos e a listagem de checkboxes de serviços em componentes puros e isolados (ex: `<PresetSelector />` e `<ServiceCheckboxList />`).

### 7. [EquipmentSelector.tsx](file:///c:/Users/Dell/Documents/GitHub/extensao-migracao/src/modules/comodato/components/EquipmentSelector.tsx) (347 linhas)
* **O que faz:** Seleção visual de ONUs e roteadores com marcações dinâmicas.
* **Como refatorar:**
  - Extrair as estilizações repetidas de marcas (NOKIA, CALIX, FIBER) para um arquivo de estilos `EquipmentSelector.css` ou usar constantes de configuração separadas, removendo código condicional e CSS inline do arquivo TSX.

### 8. [ComodatoModule.tsx](file:///c:/Users/Dell/Documents/GitHub/extensao-migracao/src/modules/comodato/ComodatoModule.tsx) (318 linhas)
* **O que faz:** Container e layout do fluxo de comodatos.
* **Como refatorar:**
  - Mover a lógica de auto-pular da fila concluída para dentro do hook `useComodato` ou em um hook de fila customizado, simplificando o componente de visualização.

### 9. [domHelpers.ts](file:///c:/Users/Dell/Documents/GitHub/extensao-migracao/src/lib/domHelpers.ts) (307 linhas)
* **O que faz:** Funções utilitárias para ler textos e mapear links na página do SGP.
* **Como refatorar:**
  - Agrupar os métodos por responsabilidade, movendo por exemplo as funções de detecção de status de contratos vinculados e offline para arquivos utilitários menores como `contractHelpers.ts`.
