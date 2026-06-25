# 🎯 Referência de Seletores SGP

> Mapeamento completo entre seletores usados na extensão e a estrutura real do HTML do SGP.
> Baseado na análise de 6 páginas HTML salvas em `htmlusados/` (25/06/2026).

## Legenda

| Ícone | Significado |
|-------|-------------|
| ✅ | Verificado no HTML real — funciona |
| ⚠️ | Parcialmente funcional ou com ressalvas |
| ❌ | Não encontrado no HTML real — fallback morto |
| ❓ | Não verificado (página não disponível) |

---

## `SELECTORS.origem` — `/admin/servicos/internet/<ID>/`

| Seletor | Chave | Status | HTML Real | Notas |
|---------|-------|--------|-----------|-------|
| `span.blue_bold` | login | ✅ | `<span class="tbold blue_bold">` (4 ocorrências) | Retorna o primeiro = Login. Ordem: Login, Senha, Login Central, Senha Central |
| `#id_servicoi-serial` | serial | ✅ | `<input id="id_servicoi-serial">` | Campo visível na tab Dados do Serviço |
| `#id_servicoi-wifi_ssid` | wifiSsid | ❓ | — | Só existe na página `/admin/network/onu/{ID}/edit/`. Chamado só na tela certa |
| `#id_servicoi-wifi_password` | wifiPassword | ❓ | — | Idem acima |
| `#id_servicoi-wifi_ssid_5` | wifiSsid5 | ❓ | — | Idem acima |
| `#id_servicoi-wifi_password_5` | wifiPassword5 | ❓ | — | Idem acima |
| `a[href*="/status/add/"].button.green` | btnCancel | ✅ | `<a class="button green" href="...status/add/">` | Botão "Cancelar" visível |
| `a[href*="/login/change/"].button.rosy` | btnAlterLogin | ✅ | `<a class="button rosy" href="...login/change/">` | Botão "Alterar Login" |
| `#detalhes a[href*="/admin/network/onu/"][href*="/edit/"].button.rosy` + fallback | btnEditOnu | ✅ | `<div id="detalhes"><a class="button rosy" href="...onu/40177/edit/">` | Dentro de `#detalhes` na tab FTTx |
| `table.contrato a[href*="/admin/servicos/internet/"]` | contractLink | ❌ | Classe real: `table.tablelistclientecontratocentralacesso` | **Não usado diretamente** — `findContractLink()` usa fallback com `.contrato` + fallback genérico |
| `#box span[style*="float: right"] .tbold, .badge.badge_3` | serviceStatus | ✅ | `<span style="float:right">...<span class="tbold">Cancelado</span>` (serviço) ou `<span class="badge badge_3">Ativo</span>` (contratos) | **CORRIGIDO** — substituiu `.ss_bold2, .status_servico, #id_status_servico` que não existiam |

---

## `SELECTORS.origemOnu` — `/admin/network/onu/<ID>/edit/`

| Seletor | Chave | Status | Notas |
|---------|-------|--------|-------|
| `#id_onutemplate` | template | ❓ | Página de edição ONU não disponível nos HTMLs |
| `#id_ident` | ident | ❓ | Idem |
| `#id_onu_login` | onuLogin | ❓ | Idem |
| `#id_onu_password` | onuPassword | ❓ | Idem |
| `#id_onu_wifi_ssid, #id_wifi_ssid, #id_wifi_ssid_24` | wifiSsid | ❓ | Múltiplos fallbacks para不同 nomes de campo |
| `#id_onu_wifi_password, #id_wifi_password, #id_wifi_password_24` | wifiPassword | ❓ | Idem |
| `#id_onu_wifi_ssid5, #id_onu_wifi_ssid_5, #id_wifi_ssid_5, #id_wifi_ssid_5g` | wifiSsid5 | ❓ | Idem |
| `#id_onu_wifi_password5, #id_onu_wifi_password_5, #id_wifi_password_5, #id_wifi_password_5g` | wifiPassword5 | ❓ | Idem |
| `#id_onu_wifi_channel, #id_wifi_channel, #id_wifi_channel_24, #id_servicoi-wifi_channel` | wifiChannel | ❓ | Idem |
| `#id_onu_wifi_channel5, ..., #id_servicoi-wifi_channel_5` | wifiChannel5 | ❓ | Idem |
| `#detalhes a[href*="/deauth/"].button.yellow` + fallback | btnDeauth | ✅ | `<a class="button yellow" href="...onu/40177/deauth/">` dentro de `#detalhes` | Confirmado no HTML |

---

## `SELECTORS.origemCancel` — `/status/add/`

| Seletor | Chave | Status | Notas |
|---------|-------|--------|-------|
| `#id_status` | status | ❓ | Página de cancelamento não disponível |
| `#id_motivo` | motivo | ❓ | Idem |
| `#id_note, #id_obs, #id_history` | note | ❓ | Múltiplos fallbacks |
| `input[type="submit"]` | btnSave | ❓ | Genérico, alta chance de funcionar |

---

## `SELECTORS.origemLogin` — `/login/change/`

| Seletor | Chave | Status | Notas |
|---------|-------|--------|-------|
| `#id_newlogin, #id_login, #id_username, #id_user-login, input[name="newlogin"], input[name="login"]` | login | ❓ | Múltiplos fallbacks para diferentes versões do SGP |
| `input[type="submit"], button[type="submit"]` | btnSave | ❓ | Genérico |

---

## `SELECTORS.destino` — `/admin/servicos/internet/<ID>/` (Destino .53)

| Seletor | Chave | Status | Notas |
|---------|-------|--------|-------|
| `a[href*="/admin/network/onu/"][href*="/detail/"]` | btnFttxDetail | ❓ | Página .53 de serviço não disponível |
| `#olt-id, #id_olt, #id_filter_olt, select[name="olt"], select[name="filter_olt"]` | oltSelect | ✅ | `<select id="olt-id">` presente na página de provisionar ONU (.53) |
| `table.tablelistunauth, table.tablelist, .table-unauth, #table-unauth` | unauthTable | ✅ | `<table class="tablelistunauth">` presente em .53 |
| `a[href*="/auth/onu/"]` | unauthLinks | ✅ | Links para autorizar ONU na tabela unauth |
| `a.button.white[onclick*="unauth_olt"]` | btnRefreshUnauth | ✅ | Botão refresh lista unauth |

---

## `SELECTORS.destinoAuth` — `/admin/network/olt/<ID>/auth/onu/`

| Seletor | Chave | Status | Notas |
|---------|-------|--------|-------|
| `#id_pon` | pon | ❓ | Página de autorização ONU (.53) não disponível |
| `#id_onutemplate` | template | ❓ | Idem |
| `#id_phy_addr` | phyAddr | ❓ | Idem |
| `#id_service-autocomplete` | serviceAutocomplete | ❓ | Campo autocomplete de serviço |
| `#id_service` | serviceHidden | ❓ | Campo hidden do serviço |
| Múltiplos WiFi SSID/Password/Channel | wifi* | ❓ | Mesmos padrões de `origemOnu` |
| `#id_onu_login` | onuLogin | ❓ | |
| `#id_onu_password` | onuPassword | ❓ | |
| `#id_mode, #id_onu_mode, #id_modo_acesso` | mode | ❓ | Modo de acesso da ONU |
| `#id_description` | description | ❓ | |
| `#id_servicoi-ip` | ip | ❓ | Campo IP |
| `input[type="submit"][value*="Cadastrar"], ...` | btnCadastrar | ❓ | Múltiplos valores possíveis |

---

## `SELECTORS.destinoActivate` — `/status/add/` (Destino .53)

| Seletor | Chave | Status | Notas |
|---------|-------|--------|-------|
| `#id_status` | status | ❓ | |
| `#id_note, #id_obs, #id_history` | note | ❓ | |
| `input[type="submit"]` | btnSave | ❓ | |

---

## `SELECTORS.tl1` — TL1 Commands

| Seletor | Chave | Status | Notas |
|---------|-------|--------|-------|
| `a[href*="/tl1/cmd/"][href*="action=add"].button.gray` | btnAdd | ❓ | |

---

## `SELECTORS.destinoIp` — `/admin/servicos/internet/<ID>/ip/add/`

| Seletor | Chave | Status | Notas |
|---------|-------|--------|-------|
| `#id_servicoi-ip` | ip | ❓ | |
| `.add_content_buttons input[type="submit"], input[type="submit"].button.green, input[type="submit"][value*="Salvar"]` | btnSave | ❓ | Múltiplos fallbacks |

---

## `SELECTORS.resetOnu`

| Seletor | Chave | Status | Notas |
|---------|-------|--------|-------|
| `a[href*="/reset/"].button.orange` | btnReset | ✅ | `<a class="button orange" href="...onu/40177/reset/">` dentro de `#detalhes` |

---

## Seletores Inline (fora de `selectors.ts`)

| Seletor | Arquivo:Ln | Status | HTML Real | Notas |
|---------|-----------|--------|-----------|-------|
| `#box.box-header` | `origem.ts:103` | ✅ | `<div id="box" class="box-header">` na página de cliente | Usado com regex `Nome/Razão Social:\s*([^\n\r]+)` |
| `#box` (sem classe) | `origem.ts:115` | ✅ | `<div id="box" style="overflow:hidden;...">` na página de serviço | **NÃO** tem `class="box-header"` no serviço |
| `table.tablelistclientecontratocentralacesso` | `origem.ts:120` | ✅ | `<table class="tablelistclientecontratocentralacesso display dataTable">` | Classe real da tabela de contratos |
| `h1` | removido | ❌ | `<h1> Serviço </h1>` (sempre genérico) | Removido de fallbacks — nunca contém nome do cliente |
| `.box-title` | `origem.ts:135` | ❌ | Não existe em nenhuma página | Mantido como último fallback (nunca matcha) |
| `.breadcrumb-item.active` | removido | ❌ | Não existe breadcrumb no SGP | Removido |
| `.nome_cliente` | `origem.ts:131` | ❌ | Não existe | Mantido como fallback morto |
| `#id_cliente_descr` | `origem.ts:132` | ❌ | Não existe | Mantido como fallback morto |
| `.badge.badge_3` | `deauthOnu.ts` | ✅ | `<span class="badge badge_3">Ativo</span>` | Status em contratos no destino (.53) |

---

## Estrutura DOM Resumida

### Página de Serviço (`/admin/servicos/internet/{id}`)
```
#box (style="overflow:hidden; padding:10px;", NO class="box-header")
  └── span[style="float:right"]
        ├── Status: <span class="tbold"> Cancelado </span>
        ├── Motivo Status: <span class="tbold"> MIGRAÇÃO SGP </span>
        └── Contrato: <span class="tbold"> 5114 </span>
```

### Página de Cliente (`/admin/cliente/{id}/contratos/`)
```
#box.box-header
  └── div
        └── span[style="float:left"]
              ├── Cliente ID: <span class="tbold">3955</span>
              ├── Nome/Razão Social: <span class="tbold">SANDRO GOMES CAMPISTA JUNIOR</span>
              └── CPF/CNPJ: <span class="tbold">096.169.047-01</span>
```

### H1 (TODAS as páginas)
```html
<div id="titlepage" style="float: left;"><h1> Serviço  </h1></div>
```
**Sempre " Serviço "** — genérico, nunca contém nome do cliente.

### Botões FTTx (tab FTTx Detalhes)
```
#detalhes
  ├── <a class="button rosy"   href=".../onu/{id}/edit/">  → Editar
  ├── <a class="button orange" href=".../onu/{id}/reset/"> → Reset
  ├── <a class="button blue"   href=".../onu/{id}/wifi/">  → WiFi
  ├── <a class="button yellow" href=".../onu/{id}/deauth/"> → Deauth
  ├── <a class="button green"  href=".../onu/{id}/reauth/"> → Reauth
  └── <a class="button gray"   href=".../onu/{id}/tl1/cmd/"> → TL1
```

### Tabela de Contratos
```html
<table class="tablelistclientecontratocentralacesso display dataTable">
  <!-- <a href="/admin/servicos/internet/{id}/"> dentro de <td> -->
```

---

## ⚠️ Riscos e Observações

1. **`#box` com/sem `class="box-header"`**: O código trata os dois casos separadamente. Na página de serviço NÃO tem classe; na página de cliente TEM. Se o SGP mudar, a detecção via `#box.box-header` quebra.

2. **`span.blue_bold` ordem**: 4 elementos na ordem fixa (Login, Senha, Central Login, Central Senha). O código pega `[0]` como login. Se o SGP adicionar/remover campos, o índice quebra.

3. **Selectors não verificados**: ~60% dos seletores em `destinoAuth`, `origemOnu`, `origemCancel`, `origemLogin` não foram verificados contra HTML real porque as páginas correspondentes não estavam disponíveis. Assumem IDs de input padrão do Django.

4. **`serviceStatus` duplo**: O seletor atual tem duas partes — uma para página de serviço (`#box span[style*="float: right"] .tbold`) e outra para página de contratos (`.badge.badge_3`). Cada página precisa de um.

5. **Página de provisionar ONU (.53)**: Confirmamos `<select id="olt-id">` e `<table class="tablelistunauth">`. O formulário de autorização em `/auth/onu/` não foi verificado.

---

*Última atualização: 25/06/2026 — Baseado nos HTMLs em `htmlusados/`.*
