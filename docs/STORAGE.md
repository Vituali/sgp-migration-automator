# 💾 Camada de Persistência

## Visão Geral

Toda persistência passa por `src/lib/storage.ts`, que abstrai `chrome.storage.local`.

## Chaves de Storage

| Chave | Tipo | Descrição |
|-------|------|-----------|
| `sgp_migration_data_{tabId}` | `MigrationData` | Dados da migração ativa por aba |
| `sgp_migration_count` | `number` | Contador global de migrações |
| `sgp_migration_stats` | `MigrationStats` | Tempo médio e total |
| `sgp_migration_history` | `MigrationHistoryItem[]` | Últimos 10 clientes |
| `sgp_ui_settings` | `UiSettings` | Preferências do usuário |
| `sgp_work_settings` | `WorkSettings` | Jornada de trabalho |
| `sgp_global_queue` | `string[]` | Fila de migração em lote |
| `sgp_servicos_data_{tabId}` | `ServicosData` | Dados do módulo Serviços |
| `sgp_migration_backup_{id}` | `MigrationData` | Backup por contrato |

## Estruturas de Dados

### `MigrationData`
```typescript
interface MigrationData {
  loginOriginal: string;     // Login no .35
  loginAlterado: string;     // Login + "1" após alteração
  servicoIdOrigem: string;   // ID do serviço no .35
  servicoIdDestino: string;  // ID do serviço no .53
  onuIdOrigem: string;       // ID da ONU no .35
  oltId: string;             // ID da OLT no .53
  oltNome: string;           // Nome da OLT
  ponId: string;             // ID do PON
  ponLabel: string;          // Label do PON
  serial: string;            // Serial/MAC da ONU
  templateNome: string;      // Nome do template
  // ... campos de WiFi, controle, etc.
  status: MigrationStatus;   // Estado atual
  completedSteps: StepId[];  // Steps concluídos
}
```

### `UiSettings`
```typescript
interface UiSettings {
  isFullyAutomatic: boolean;
  isSimulationMode: boolean;
  autoConfirm: boolean;
  autoSkipOfflineAndMigrated: boolean;
  showDataPreview: boolean;
  disableOltAltoAlert: boolean;
  currentMode: WorkMode; // "migration" | "comodato" | "servicos" | "menu"
  // ...
}
```

## Padrões de Uso

### Migração por Aba
Os dados de migração são armazenados POR ABA usando `tabId`:
```typescript
const tabId = await storage.getCurrentTabId();
const key = `sgp_migration_data_${tabId}`;
```
Isso permite múltiplas migrações simultâneas em abas diferentes.

### Atualização de Dados
Sempre usar `storage.setMigrationData()` para persistir, nunca `chrome.storage.local.set()` diretamente.

### Leitura Segura
Sempre usar `storage.getMigrationData()` que já trata o caso de dados corrompidos ou inexistentes.
