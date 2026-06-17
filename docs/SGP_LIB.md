# 🔧 Camada SGP (src/lib/)

## Visão Geral

A camada `lib/` é o coração da extensão. Contém toda a lógica de interação com o SGP, isolada de React.

## Módulos

### `src/lib/sgp/` — Automação SGP

#### `origem.ts` (532 linhas)
Funções para ações no servidor .35:
- `collectServiceData()` — Coleta dados do serviço (login, cliente, documento, WiFi, IP)
- `parseFttxDetails()` — Extrai dados da aba FTTx Detalhes (OLT, PON, serial)
- `collectOnuData()` — Coleta dados da página de edição de ONU
- `goToEditOnu()` — Navega para a página de edição de ONU
- `deauthOnu()` — Descadastra (Deauth) a ONU na OLT
- `cancelContract()` — Preenche e submete formulário de cancelamento
- `changeLogin()` — Altera o login (adiciona sufixo "1")

#### `destino.ts` (332 linhas)
Funções para ações no servidor .53:
- `waitAjax()` — Aguarda indicador AJAX do SGP desaparecer
- `autoSelectUnauthOnu()` — Seleciona a OLT correta no select
- `searchAndClickOnu()` — Busca ONU por serial na tabela de não-autorizadas
- `fillAuthOnu()` — Preenche formulário de provisionamento
- `activateClient()` — Ativa cliente (status ATIVO)
- `sendTl1()` — Executa comando TL1

#### `search.ts` (205 linhas)
Funções de busca:
- `autoSearchLogin()` — Busca por login na página
- `autoSearchContract()` — Busca contrato por ID com autocomplete
- `findClientViaAutocomplete()` — Busca cliente via API de autocomplete (background script)

#### `comodato.ts` (113 linhas)
- `checkExistingComodatos()` — Verifica comodatos existentes no .53 (fetch via background)

#### `clickUtils.ts` (63 linhas)
- `clickOrSimulate()` — Clique com bypass de CSP e modo simulação
- `clickInMainWorld()` — Clique via ponte Main World

#### `waitFor.ts` (33 linhas)
- `waitForElement()` — Polling até elemento aparecer no DOM
- `waitForText()` — Polling até elemento com texto específico aparecer

### `src/lib/domHelpers/` — Utilitários DOM

#### `serviceStatus.ts` (41 linhas)
- `getServiceIssue()` — Detecta se serviço está offline ou já migrado
- `isOfflineElement()` — Atalho para `getServiceIssue() !== null`

#### `contractLink.ts` (164 linhas)
- `findContractLink()` — Encontra o link correto do contrato em uma lista de elementos, usando:
  1. Match exato de login no texto
  2. Match no href
  3. Match inteligente por linha (valida nome + login)
  4. Fallback por ID calculado (+121896 no .53)

#### `tabValidator.ts` (170 linhas)
- `isCorrectTab()` — Verifica se a aba atual pertence ao cliente sendo migrado. Usa:
  1. ID na URL vs IDs conhecidos
  2. Texto na página (login, nome, documento)
  3. Elementos de input com valores conhecidos

#### `textUtils.ts` (22 linhas)
- `normalizeStr()` — Normaliza string (lowercase, remove acentos, trim)
- `getTextDeep()` — Extrai texto profundo incluindo iframes e shadow DOM

### `src/lib/detect.ts` — Roteamento
- `detectScreen()` → `SGPScreen` — Detecta em qual tela do SGP o usuário está baseado na URL e pathname

### `src/lib/selectors.ts` — Seletores Centralizados
Um único objeto `SELECTORS` com todos os seletores CSS/XPath, organizados por:
- `origem` — Seletores da página de serviço no .35
- `origemOnu` — Seletores da página de edição de ONU
- `origemCancel` — Seletores do formulário de cancelamento
- `origemLogin` — Seletores do formulário de alteração de login
- `destino` — Seletores da página de serviço no .53
- `destinoAuth` — Seletores do formulário de provisionamento
- `destinoActivate` — Seletores do formulário de ativação
- `tl1` — Seletores do terminal TL1
- `destinoIp` — Seletores do formulário de IP fixo
- `resetOnu` — Seletores do botão de reset FHTT

### `src/lib/toast.ts` — Notificações
`ToastManager` com métodos `success()`, `error()`, `warning()`, `info()`.

### `src/lib/notifications.ts` — Sons
`playNotificationSound()` usando Web Audio API (sine/sawtooth waves).

### `src/lib/select2.ts` — Ponte Select2
`select2SetValue()` e `select2SetByText()` — Disparam eventos customizados para o Main World manipular selects Select2.
