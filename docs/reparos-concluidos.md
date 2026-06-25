# 🔧 Revisão de Código — Bugs & Melhorias

> Documento interno. Ferramenta será descartada após fim da migração.
> Foco no que **impacta o funcionamento agora**. Sem refactors cosméticos.

---

## ✅ Tipagem Forte para Mensagens do Runtime Chrome

> **Skill:** Chrome Extension & Message Typing (Matt Pocock)

**O que foi implementado:**

1. **Criado `src/types/messages.ts`** com discriminating unions completas:
   - `BackgroundRequest` — cobre os 7 tipos de mensagem (`PING`, `GET_TAB_ID`, `OPEN_TAB`, `CLOSE_TAB`, `FETCH_AUTOCOMPLETE`, `FETCH_TEXT`, `COUNT_ACTIVE_TABS`)
   - `BackgroundResponse` — cobre todas as formas de resposta

2. **`background/index.ts`** atualizado:
   - Listener tipado com `message: BackgroundRequest` e `sendResponse: (r: BackgroundResponse) => void`
   - Cast inline anônimo de 7 campos substituído por `MigrationData | undefined`
   - Casts de `newVal`/`oldVal` no `storage.onChanged` substituídos por `Pick<MigrationData, "status" | "searchContractId">`

3. **Todos os 10 call sites** nos content scripts tipados com `chrome.runtime.sendMessage<BackgroundRequest, BackgroundResponse>(...)`.

**Correções adicionais:**
- ⚠️ Bug de import corrigido: `messages.ts` importava `MigrationData` via `"../types/migration"` (path circular). Corrigido para `"./migration"`.
- `tsc --noEmit` passou sem erros após as correções.

---

## 🐛 Bugs que Travam a Automação

### 1. `handleProvision` nunca reseta `isProcessing`

**Arquivo:** `src/content/hooks/useMigrationAutomation.ts:604`

O bloco `finally` está vazio. Se `fillAuthOnu` não causar navegação (modo simulação, erro de validação, CSP bloqueando), `isProcessing.current` fica `true` pra sempre. A automação morre.

**Conserto rápido:** adicionar no `finally`:
```ts
setTimeout(() => { isProcessing.current = false; }, 5000);
```

---

### 2. `fillAuthOnu` resolve Promise antes da página navegar

**Arquivo:** `src/lib/sgp/destino.ts:266`

A Promise resolve dentro do `setTimeout` imediatamente após chamar `clickOrSimulate`, sem esperar a navegação. O handler seguinte roda no contexto da página errada.

**Impacto:** Race condition entre `handleProvision` finalizar e a página .53 carregar.

---

### 3. `updateData` sobrescreve dados com closure stale

**Arquivo:** `src/content/Sidebar.tsx:39`

```ts
const updated = { ...(saved || data), ...newData };
```
Se duas chamadas `updateData` ocorrerem antes do React re-renderizar, a mais antiga sobrescreve a mais nova. `data` no closure está desatualizado.

---

### 4. `addMigrationHistoryItem` permite duplicatas

**Arquivo:** `src/lib/storage.ts:191`

Só verifica se o login é igual ao **primeiro** item do histórico. Se o mesmo login reaparecer depois de 1 item diferente, entra duplicado.

---

### 5. `isAlreadyMigratedOrActive` lê TODO storage local

**Arquivo:** `src/lib/storage.ts:225`

```ts
const all = await chrome.storage.local.get(null);
```
Puxa **tudo** que existe no storage da extensão. Pode ficar lento com muitas abas/dados acumulados.

---

## ⚡ Performance (impacta uso diário)

### 6. `useEffect` principal com 30+ dependências

**Arquivo:** `src/modules/migracao/hooks/useMigration.ts:516`

O effect recria observers, intervals e event listeners em quase todo re-render. Causa piscadas e reprocessamento desnecessário.

---

### 7. MutationObserver + heartbeat disputando

**Arquivo:** `src/modules/migracao/hooks/useMigration.ts:492-513`

Tem `MutationObserver` (debounced 300ms) E `setInterval` (1000ms) chamando a mesma `run()`. O `heartbeatSkipped` é frágil — os dois disparam juntos e um cancela o outro.

**Sugestão:** Manter só o `MutationObserver` e aumentar o heartbeat pra 3s como fallback.

---

### 8. Seletores genéricos varrendo o DOM inteiro

**Arquivo:** `src/lib/sgp/origem.ts:84`

```ts
const allLabels = $$("td, span, b, label, div");
```
Isso retorna **milhares** de elementos. Cada chamada do `collectServiceData` faz isso 2x.

---

## 🧹 Código Duplicado (risco de inconsistência)

### 9. Detecção offline/migrated replicada em 4 lugares

- `src/modules/migracao/hooks/screenHandlers/autoStart.ts:48`
- `src/modules/migracao/hooks/screenHandlers/origemCliente.ts:129`
- `src/modules/migracao/hooks/screenHandlers/origemServicoList.ts:42`
- `src/content/hooks/useMigrationAutomation.ts:261`

Mesmo fluxo de "verifica status → pula fila → toast → next". Se um comportamento mudar, precisa alterar nos 4.

---

## 🔢 Magic Numbers (quebram fácil)

| Arquivo | Linha | Número | Contexto |
|---------|-------|--------|----------|
| `contractLink.ts` | 161 | `+ 121896` | Offset de ID de contrato .35 → .53 |
| `MigrationContainer.tsx` | 259 | `+ 119899` | Offset de ID de cliente .35 → .53 |
| `MigrationContainer.tsx` | 257 | `< 20500` | Threshold de contrato antigo |

Se o banco de dados mudar (nova migração, restore, etc.), esses números quebram e ninguém vai lembrar de onde vieram.

---

## 🛡️ Segurança (baixo risco, mas registrar)

### 10. CustomEvents sem validação de origem

`SGP_CLICK_ELEMENT`, `SGP_SELECT2_SET_VALUE`, etc. usam token de sessão, mas qualquer script injetado na página pode disparar esses eventos se souber o nome.

### 11. `clickOrSimulate` aplica estilo visual em produção

**Arquivo:** `src/lib/sgp/clickUtils.ts:37`

Em modo simulação, `htmlEl.style.outline = "4px solid #f38ba8"` — modifica o DOM da página do SGP mesmo em produção (só não clicka).

---

---

## 🔍 Análise com HTML Real do SGP (25/06/2026)

> HTMLs salvos em `htmlusados/` — 6 páginas cobrindo todos os passos da migração.

### 📄 Páginas analisadas

| # | Arquivo | URL | Tipo |
|---|---------|-----|------|
| 1 | `SGP - ABA CONTRATOS DENTRO - ABA DADOS DO SERVIÇO.html` | `/admin/servicos/internet/3763/` (tab Dados do Serviço) | Origem (.35) |
| 2 | `SGP - ABA CONTRATOS DENTRO - ABA INFORMAÇOES TECNICAS.html` | `/admin/servicos/internet/3763/` (tab Informações Técnicas, AJAX) | Origem (.35) |
| 3 | `SGP - ABA CONTRATOS DENTRO - ABA FTTX DETALHES.html` | `/admin/servicos/internet/3835/` (tab FTTx Detalhes) | Origem (.35) |
| 4 | `SGP 53 - ABA CONTRATOS DENTRO - ABA PROVISIONAR ONU.html` | `/admin/servicos/internet/124380/` (tab Provisionar ONU) | Destino (.53) |
| 5 | `SGP - ABA CONTRATOS.html` | `/admin/cliente/3955/contratos/` (listagem contratos) | Origem (.35) |
| 6 | `SGP — Origem Cliente.html` | `/admin/cliente/3955/contratos/` (idêntico ao #5) | Origem (.35) |

### 🐛 Seletores QUEBRADOS (não existem no DOM real)

| Seletor | Arquivo:Ln | HTML Real | Impacto |
|---------|-----------|-----------|---------|
| `table.contrato` | `selectors.ts:14` | Classe real: `tablelistclientecontratocentralacesso` | Seletor não usado diretamente (só `findContractLink` que usa abordagem diferente) — baixo risco |
| `.ss_bold2, .status_servico, #id_status_servico` | `selectors.ts:15` | Status está em `#box span[style*="float: right"] .tbold` (serviço) ou `.badge.badge_3` (contratos) | **✅ CORRIGIDO HOJE** — `deauthOnu.ts` e `useMigration.ts` não detectavam status |
| `#id_servicoi-wifi_ssid` etc. | `selectors.ts:6-9` | Só existem na página `/admin/network/onu/{ID}/edit/` | Não temos o HTML dessa página — provavelmente OK, só é chamado na tela certa |
| `.box-title` | `origem.ts:135` (fallback) | Classe não existe em NENHUM HTML | Já movido pra último — nunca matcha, mas não quebra |
| `.breadcrumb-item.active` | `useMigrationAutomation.ts:341` | **Não existe breadcrumb em nenhuma página** | Fallback removido (breadcrumb não existe no SGP) |
| `.nome_cliente`, `#id_cliente_descr` | `origem.ts:131-132` | **Não existem em nenhum HTML** | Fallbacks removidos/ignorados |
| `h1.page-header` | `origem.ts:133` | `<h1> Serviço </h1>` (genérico, SEM classe) | Nunca matcha — seguro |

### ✅ O que FUNCIONA (confirmado pelo HTML)

| Seletor | HTML Real | Observação |
|---------|-----------|------------|
| `span.blue_bold` | `<span class="tbold blue_bold">` (4 ocorrências) | ✅ Retorna o primeiro = Login |
| `#id_servicoi-serial` | `<input id="id_servicoi-serial">` | ✅ |
| `a[href*="/status/add/"].button.green` | `<a class="button green" href=".../status/add/">` | ✅ |
| `a[href*="/login/change/"].button.rosy` | `<a class="button rosy" href=".../login/change/">` | ✅ |
| `#detalhes a[href*="/edit/"].button.rosy` | `<a class="button rosy" href=".../onu/{id}/edit/">` dentro de `#detalhes` | ✅ |
| `#detalhes a[href*="/deauth/"].button.yellow` | `<a class="button yellow" href=".../onu/{id}/deauth/">` | ✅ |
| `#olt-id` | `<select id="olt-id">` na página destino (.53) | ✅ |
| `table.tablelistunauth` | `<table class="tablelistunauth">` na página destino | ✅ |
| `a[href*="/auth/onu/"]` | Links na tabela unauth para autorizar ONU | ✅ |
| `a.button.white[onclick*="unauth_olt"]` | Botão refresh lista unauth | ✅ |

### 🏗️ Estrutura real do DOM (descobertas críticas)

#### Página de Serviço (Dados do Serviço) — `/admin/servicos/internet/{id}`
```html
<div id="box" style="overflow: hidden; padding: 10px;">
  <!-- NOTA: NÃO tem class="box-header"! Diferente da página de cliente -->
  <span style="float: right; padding-right: 20px;">
    Status: <span class="tbold"> Cancelado </span> <br>
    Motivo Status: <span class="tbold"> MIGRAÇÃO SGP </span> <br>
    Contrato: <span class="tbold"> 5114 </span> <br>
    ...
  </span>
  <!-- Lado esquerdo -->
  Data Cadastro: <span class="tbold"> 10/01/2018 </span> <br>
  Login: <span class="tbold blue_bold"> sandrogomes1 </span> <br>
  Senha: <span class="tbold blue_bold"> 123456 </span> <br>
  ...
</div>
```

#### Página de Cliente (Contratos) — `/admin/cliente/{id}/contratos/`
```html
<div id="box" class="box-header">  <!-- TEM class="box-header"! -->
  <div>
    <span style="float: left;">
      Cliente ID: <span class="tbold">3955</span><br>
      Nome/Razão Social: <span class="tbold">SANDRO GOMES CAMPISTA JUNIOR</span><br>
      CPF/CNPJ: <span class="tbold">096.169.047-01</span><br>
    </span>
  </div>
</div>
```

#### H1 é SEMPRE " Serviço " (genérico) em TODAS as páginas
```html
<div id="titlepage" style="float: left;"><h1> Serviço  </h1> </div>
```

#### Login (`span.blue_bold`) retorna 1º de 4 na ordem:
1. `sandrogomes1` (Login)
2. `123456` (Senha)
3. `sandrogomes` (Login da Central)
4. `14172526` (Senha da Central)

#### Botões FTTx dentro de `#detalhes`:
```html
<div id="detalhes">
  <a class="button rosy" href="/admin/network/onu/40177/edit/">Editar</a>
  <a class="button orange" href="/admin/network/onu/40177/reset/">Reset</a>
  <a class="button blue" href="/admin/network/onu/40177/wifi/">WiFi</a>
  <a class="button yellow" href="/admin/network/onu/40177/deauth/">Deauth</a>
  <a class="button green" href="/admin/network/onu/40177/reauth/">Reauth</a>
  <a class="button gray" href="/admin/network/onu/40177/tl1/cmd/">TL1</a>
</div>
```

#### Tabela de contratos na listagem:
```html
<table class="tablelistclientecontratocentralacesso display dataTable">
  <!-- Linhas com <a href="/admin/servicos/internet/{id}/"> -->
```

### 🔧 Correções aplicadas HOJE com base no HTML

1. **`serviceStatus`** (`selectors.ts:15`):
   - Antes: `.ss_bold2, .status_servico, #id_status_servico` (NENHUM existe)
   - Agora: `#box span[style*="float: right"] .tbold, .badge.badge_3` (funciona em serviço E contratos)

2. **Nome do cliente na página de cliente** (`origem.ts:103-113`, NOVO):
   - Antes: Só procurava em `<td>`/`<label>` — nunca achava na página de cliente
   - Agora: Busca `#box.box-header` com regex `Nome/Razão Social:\s*([^\n\r]+)`
   - Extrai `SANDRO GOMES CAMPISTA JUNIOR` direto do HTML real

3. **Removido `h1` do fallback** (`useMigrationAutomation.ts:339`):
   - `h1` é sempre " Serviço " — não tem o nome do cliente

4. **Reordenados fallbacks** (`origem.ts:129-136`):
   - `.box-title` moveu pra último (não existe mesmo, mas seguro)

### ⚠️ Observações importantes

- **`#box` no serviço vs cliente**: Na página de serviço NÃO tem `class="box-header"`, só `style="overflow: hidden; padding: 10px;"`. Na página de cliente TEM `class="box-header"`. Nosso código trata os dois casos separadamente.
- **Não existe breadcrumb** no SGP — fallback de breadcrumb nunca funciona.
- **`span.blue_bold` retorna 4 elementos** — a ordem (Login, Senha, Central Login, Central Senha) é consistente, mas se o SGP mudar, o Login pode não ser o primeiro.
- **Status "Pendente"** de `deauthOnu.ts` (pós change_login): agora com o seletor corrigido, o `statusText === "pendente"` vai funcionar.

---

## Como usar este documento

- Issues **1-5**: Corrigir **agora** — afetam migrações em andamento.
- Issues **6-8**: Monitorar — se a extensão ficar lenta, atacar essas.
- Issue **9**: Se precisar mudar comportamento de skip, refatorar antes.
- **Seletores quebrados**: Corrigir **antes da próxima migração** — afetam detecção de status e link de contrato.
- Magic numbers: Anotar num canto visível pra quando o banco mudar.
