# 🛰️ SGP Migration Automator

**SGP Migration Automator** é uma extensão Chrome (Manifest V3) para automatizar a migração de clientes entre instâncias do sistema SGP (.35 Origem → .53 Destino).

## 🚀 Funcionalidades

- **Migração Automática**: Coleta, cancelamento, troca de login, descadastro de ONU na origem e ativação + provisionamento no destino.
- **Módulo de Comodato**: Fluxo dedicado para saída de equipamentos em comodato.
- **Módulo de Serviços Digitais**: Automação de cadastro de serviços no destino.
- **Fila em Lote**: Processamento sequencial de múltiplos contratos.
- **Vigia Online**: Monitoramento em tempo real do status do cliente no destino.
- **Estabilidade Fiberhome**: Delay de segurança para OLTs sensíveis (FHTT/NBEL).

## 🛠️ Stack

React 19 + TypeScript + Vite + CRXJS + Chrome Storage API + Vanilla CSS

## 📁 Estrutura

```
src/
├── content/               # Sidebar e componentes de UI
│   ├── Sidebar.tsx        # Componente raiz (~300 linhas)
│   ├── sidebar.css        # Estilos Catppuccin Mocha
│   ├── components/        # StepList, DataPreview, WorkPace, etc.
│   └── hooks/             # usePollingLoop, useMigrationAutomation, etc.
├── modules/               # Módulos de fluxo por modo de trabalho
│   ├── migracao/          # MigrationModule + components/
│   ├── comodato/          # ComodatoModule + components/ + hooks/
│   └── servicos/          # ServicosModule + hooks/ + utils/
├── lib/                   # Utilitários de baixo nível
│   ├── constants.ts       # INITIAL_DATA e constantes compartilhadas
│   ├── sgp.ts             # Automações de DOM do SGP
│   ├── storage.ts         # Chrome Storage API wrapper
│   ├── selectors.ts       # Seletores CSS centralizados
│   ├── detect.ts          # Detecção de tela SGP
│   └── domHelpers.ts      # Helpers de DOM
└── types/                 # MigrationData, StepId, ServicosData
```

## ⚙️ Desenvolvimento

```bash
npm install
npm run dev    # Hot-reload em dist/
```

Carregue a pasta `dist` em `chrome://extensions` (Modo Desenvolvedor).

## 📝 Notas v1.0.0

- Animação RGB no título em modo automático
- Delay 400ms para descadastro Fiberhome
- Busca automática via URL `?ext_search_login=`
- Suporte a OLT Nokia Alto com alerta de segurança
