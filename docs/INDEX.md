# 📚 Documentação do Nexus SGP

## Guias

- [**Arquitetura**](ARCHITECTURE.md) — Visão geral da estrutura do projeto
- [**Fluxo de Migração**](MIGRATION_FLOW.md) — Detalhes do módulo de migração
- [**Camada SGP**](SGP_LIB.md) — Documentação da biblioteca de automação
- [**Persistência**](STORAGE.md) — Camada de dados e storage
- [**Contribuição**](CONTRIBUTING.md) — Como adicionar novas features

## Resumo do Projeto

### Stack
- **Frontend**: React 19 + TypeScript 6
- **Build**: Vite 8 + @crxjs/vite-plugin
- **Estilização**: CSS Modules + Design Tokens
- **Persistência**: chrome.storage.local

### Módulos
1. **Migração** (.35 → .53) — Fluxo principal (11 steps)
2. **Comodato** — Gestão de equipamentos em comodato
3. **Serviços** — Operações em massa de serviços

### Estrutura Atual (após refatoração)

```
src/
├── 72 arquivos .ts/.tsx
├── 14 arquivos .css
├── 9 diretórios de módulos
└── ~14.000 linhas totais
```

### Build
```bash
npm run dev      # Desenvolvimento com hot-reload
npm run build    # Build completo (format + lint + tsc + vite)
npm run lint     # ESLint
npm run format   # Prettier
```
