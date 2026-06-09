# 🛰️ SGP Extension - Guia de Desenvolvimento e Manutenção

Guia para desenvolvedores e assistentes de IA entenderem a arquitetura, estrutura e convenções do projeto.

---

## 📂 Arquitetura

```
src/
├── content/               # Content script (Sidebar)
│   ├── Sidebar.tsx        # Componente raiz — máx 300 linhas
│   ├── sidebar.css        # Tema Catppuccin Mocha
│   ├── components/        # StepList, DataPreview, WorkPace, etc.
│   └── hooks/             # Custom hooks
│       ├── usePollingLoop.ts         # Loop de monitoramento 500ms
│       ├── useMigrationAutomation.ts # Ações de automação DOM
│       ├── useMigrationQueue.ts      # Fila em lote
│       └── useDeveloperMode.ts       # Modo desenvolvedor
├── modules/
│   ├── migracao/          # MigrationModule + OrigemActionsPanel + DestinoActionsPanel
│   ├── comodato/          # ComodatoModule + components/ + hooks/
│   └── servicos/          # ServicosModule + hooks/ + utils/
├── lib/
│   ├── constants.ts       # INITIAL_DATA e constantes
│   ├── sgp.ts             # Automações DOM do SGP
│   ├── storage.ts         # Chrome Storage API
│   ├── selectors.ts       # Seletores CSS/XPath
│   ├── detect.ts          # Detecção de tela
│   ├── domHelpers.ts      # Helpers DOM
│   ├── toast.ts           # Sistema de notificações
│   ├── notifications.ts   # Sons de notificação
│   ├── waitFor.ts         # Async waiters
│   └── select2.ts         # Integração Select2
└── types/
    ├── migration.ts       # MigrationData, StepId, MigrationStatus
    └── servicos.ts        # ServicosData
```

---

## 📏 Regras de Tamanho

- **Componentes**: máx **300 linhas**
- **Custom Hooks**: máx **400 linhas**
- **Lib**: máx **600 linhas** por arquivo

---

## 🔒 TypeScript Estrito

```typescript
// ❌ NUNCA use 'any'
// ✅ Use 'unknown' com type guards
// ✅ Use utility types: Partial<T>, Pick<T, K>
```

Todas as propriedades `window._*` são declaradas em `src/vite-env.d.ts`.

---

## 🔄 Fluxo de Migração

1. **Coleta (.35)**: `sgp.collectServiceData()` — login, contrato, serial, WiFi, IP
2. **Cancelamento (.35)**: `sgp.cancelContract()` — motivo "MIGRAÇÃO SGP"
3. **Troca de Login (.35)**: `sgp.changeLogin()` — adiciona sufixo "1"
4. **Descadastro ONU (.35)**: `sgp.deauthOnu()` — delay 400ms Fiberhome
5. **Ativação (.53)**: `sgp.activateClient()` — status ATIVO
6. **Provisionamento (.53)**: `sgp.fillAuthOnu()` — template, PON, WiFi, modo
7. **Vigia Online (.53)**: Polling de sinal TL1/FTTx

---

## 🎨 Estilos

- **Nunca** use `style={{}}` em novos componentes
- Declare classes em `sidebar.css`
- Paleta Catppuccin Mocha (`--sgp-bg-base`, `--sgp-accent`, etc.)

---

## ✅ Checklist de Review

- [ ] Componente < 300 linhas?
- [ ] Sem `any` no TypeScript?
- [ ] Sem estilos inline JSX?
- [ ] Listeners limpos no cleanup?
- [ ] `isProcessing.current` resetado em todos os caminhos?
- [ ] Sem `innerHTML`?
- [ ] `npm run build` passa?
