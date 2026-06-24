# 🔍 Itens Pendentes de Revisão e Refatoração — SGP Migration Automator

Este documento contém a lista de tarefas técnicas de melhoria e segurança que **ainda precisam ser implementadas** no projeto.

> _Nota: Os itens concluídos foram arquivados em [reparos-concluidos.md](file:///c:/Users/Dell/Documents/GitHub/extensao-migracao/docs/reparos-concluidos.md)._

---

## 📋 Checklist de Tarefas Pendentes (Foco)

| Prioridade | Item                                               | Componente / Arquivo(s)            | Esforço |
| ---------- | -------------------------------------------------- | ---------------------------------- | ------- |
| 🔴 P0      | **Implementar Token Compartilhado para Segurança** | `inject.js`, `clickUtils.ts`, etc. | M       |
| 🟡 P1      | Reduzir prop drilling usando React Context         | `MigrationContainer` / `Module`    | G       |
| 🔵 P2      | Quebrar `useComodato.ts` (~1.500 linhas)           | `useComodato.ts`                   | G       |
| 🔵 P2      | Separar ref/state da propriedade `isProcessing`    | `Sidebar.tsx`                      | P       |
| ⚪ P3      | Extrair lógica de "pular offline/migrado" da fila  | Vários arquivos                    | P       |
| ⚪ P3      | Cachear DOM queries frequentes via `WeakRef`       | `useMigration.ts`                  | P       |
| ⚪ P3      | Limtar a profundidade recursiva de `getTextDeep`   | `textUtils.ts`                     | P       |
| ⚪ P3      | Unificar funções `cleanName` e `normalizeStr`      | `origem.ts`, `textUtils.ts`        | P       |
| ⚪ P3      | Adicionar Testes Unitários e de Integração         | —                                  | G       |

_Legenda de Esforço: P = Pequeno (horas), M = Médio (dias), G = Grande (semanas)_

---

## 1. 🔴 Segurança: Implementar Token Compartilhado (M)

A comunicação atual entre o _content script_ (mundo isolado) e o _injected script_ (mundo principal da página) utiliza eventos customizados do DOM:

- `SGP_CLICK_ELEMENT`
- `SGP_SELECT2_SET_VALUE`
- `SGP_SELECT2_SET_BY_TEXT`

**Vulnerabilidade:** Qualquer script malicioso rodando no SGP pode disparar estes eventos e simular cliques ou ações da extensão.
**Solução Planejada:**

1. Gerar um token aleatório na inicialização do content script.
2. Injetar o token como um atributo no `documentElement` (ex: `data-sgp-token="uuid"`).
3. O script injetado (`inject.js`) lê o token e o anexa no `detail` de todos os eventos disparados.
4. O content script valida se o token recebido no evento bate com o gerado antes de executar a ação.

---

## 2. 🟡 Arquitetura: Reduzir Prop Drilling com Context (G)

Muitas propriedades e manipuladores (ex: `data`, `updateData`, `isProcessing`, etc.) são passados manualmente por múltiplos níveis de componentes:
`Sidebar -> MigrationContainer -> MigrationModule -> Cards`.

**Solução Planejada:** Criar um `MigrationContext` e encapsular as variáveis de estado comuns para que os componentes folha (como os cards de serviço e inputs) acessem o estado diretamente via hook `useMigrationContext()`.

---

## 3. 🔵 Manutenibilidade: Modularizar `useComodato.ts` (G)

O arquivo `useComodato.ts` cresceu excessivamente e contém responsabilidade mista de controle de tela, leitura do DOM e submissão de formulários.
**Solução Planejada:** Dividir em handlers menores separados por tela/ação, similar ao que foi feito na modularização do `useMigration.ts` com os `screenHandlers/`.

---

## 4. ⚪ Otimizações de Código e Performance (P)

### Cache de DOM Queries

Evitar requisições repetidas ao DOM no heartbeat/observer cacheando as referências de elementos comuns e invalidando-as somente em mudanças de URL.

### Otimização do `getTextDeep`

Atualmente ele varre toda a estrutura do DOM recursivamente (incluindo sub-iframes) para buscar textos do terminal TL1. É preciso limitar a profundidade ou restringir a busca aos elementos de contêiner do terminal.

### Unificação de Funções Auxiliares

Mesclar funções com objetivos idênticos como `cleanName` e `normalizeStr` em uma única biblioteca comum de tratamento de strings.
