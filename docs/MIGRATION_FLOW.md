# 🔄 Fluxo de Migração

## Visão Geral

A migração transfere um cliente do SGP .35 (origem) para o .53 (destino) através de etapas sequenciais.

## Etapas (Steps)

| Step ID               | Descrição                                 | Obrigatório |
| --------------------- | ----------------------------------------- | ----------- |
| `collect`             | Coleta de dados do serviço                | Sim         |
| `cancel_contract`     | Cancelar contrato no .35                  | Sim         |
| `change_login`        | Adicionar sufixo "1" ao login             | Sim         |
| `edit_onu`            | Editar ONU no .35 (pulado para FHTT/NBEL) | Condicional |
| `deauth_onu`          | Descadastrar ONU no .35                   | Sim         |
| `find_client_destino` | Localizar cliente no .53                  | Sim         |
| `activate_client`     | Ativar cliente no .53                     | Sim         |
| `set_fixed_ip`        | Configurar IP Fixo                        | Condicional |
| `auth_onu`            | Provisionar ONU no .53                    | Sim         |
| `tl1`                 | Comando Terminal / Reset FHTT             | Condicional |
| `check_online`        | Verificar conexão                         | Sim         |

## Arquivos Principais

### `src/modules/migracao/MigrationModule.tsx`

Componente principal de UI. Renderiza cards de ação baseado na tela atual do SGP.

**Como adicionar um novo card:**

1. Crie o componente em `src/modules/migracao/components/`
2. Adicione no barrel export `components/index.ts`
3. Importe e renderize em `MigrationModule.tsx` dentro do bloco condicional correto

### `src/modules/migracao/MigrationContainer.tsx`

Container que conecta dados (storage) com a UI. Gerencia:

- Contador de migrações
- Estatísticas (tempo médio)
- Histórico
- Handlers de finalização (reset, comodato)

### `src/modules/migracao/hooks/useMigration.ts`

Hook principal (~650 linhas). Responsável por:

- Monitorar a página utilizando um `MutationObserver` (debounce de 300ms) com listeners de SPA (`popstate`, `hashchange`) e um heartbeat de fallback de 1s.
- Delegar a execução da automação de cada tela específica para os screen handlers em `src/modules/migracao/hooks/screenHandlers/` usando a função `dispatchScreenHandlers`.
- Handlers principais e gerenciamento de estado delegados para `useMigrationAutomation`.

### `src/modules/migracao/utils/stepConfig.ts`

Configuração pura dos steps:

- `getModelFlags(serial)` → Detecta modelo FHTT/NBEL
- `buildSteps(data)` → Monta lista dinâmica de steps
- `getCurrentStep(steps, completedSteps, screen, data)` → Calcula step atual

### `src/content/hooks/useMigrationAutomation.ts`

Handlers de automação:

- `handleCollectOnu()` → Coleta dados da ONU
- `handleGoToCancel()` → Navega para cancelamento
- `handleGoToChangeLogin()` → Navega para alterar login
- `handleCancel()` → Executa cancelamento
- `handleChangeLogin()` → Executa troca de login
- `handleActivate()` → Ativa cliente no destino
- `handleStartMigration()` → Inicia fluxo completo
- `handleOpenDestinoSearch()` → Abre busca no .53
- `handleDeauth()` → Descadastra ONU
- `handleProvision()` → Provisiona ONU
- `handleSetFixedIp()` → Configura IP fixo
- `handleSearchOnu()` → Busca OLT/Serial

## Automação por Tela

### Origem (.35)

| Tela                     | Ação Automática                           |
| ------------------------ | ----------------------------------------- |
| `origem_cliente`         | Clica na aba Contratos, encontra contrato |
| `origem_servico_list`    | Auto-entra no contrato se único resultado |
| `origem_servico`         | Coleta dados, inicia migração             |
| `origem_contrato_cancel` | Preenche formulário de cancelamento       |
| `origem_login_change`    | Altera login para original+"1"            |
| `origem_onu_edit`        | Coleta dados da ONU e salva               |

### Destino (.53)

| Tela                   | Ação Automática                        |
| ---------------------- | -------------------------------------- |
| `destino_cliente_list` | Encontra contrato do cliente           |
| `destino_servico`      | Ativa cliente, busca OLT               |
| `destino_status_add`   | Preenche ativação como ATIVO           |
| `destino_fttx`         | Aguarda potência, navega para TL1      |
| `destino_onu_tl1`      | Detecta COMPLD, marca concluído        |
| `destino_auth_onu`     | Preenche formulário de provisionamento |
| `destino_ip_add`       | Configura IP fixo                      |

## Modelos de ONU

| Prefixo | Modelo     | Fluxo Diferenciado                       |
| ------- | ---------- | ---------------------------------------- |
| `ALCL`  | Alcatel    | Completo (todos os steps)                |
| `FHTT`  | Fiberhome  | Pula `edit_onu`, faz Reset em vez de TL1 |
| `NBEL`  | Nokia/NBEL | Pula `edit_onu`, pula TL1 completamente  |

## Adicionando Novo Step

1. Adicione o ID em `src/types/migration.ts` (tipo `StepId`)
2. Adicione na lista em `src/modules/migracao/utils/stepConfig.ts` (`buildSteps`)
3. Adicione ou modifique a lógica de automação no screen handler correspondente dentro de `src/modules/migracao/hooks/screenHandlers/`
4. Adicione handler em `useMigrationAutomation.ts` se necessário
5. Adicione card de UI em `MigrationModule.tsx` ou componente extraído
6. Mapeie no `getCurrentStep()` se precisar forçar step por tela
