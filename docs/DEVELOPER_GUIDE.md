# 🛰️ SGP Extension - Guia de Desenvolvimento e Manutenção

Este documento foi criado para ajudar desenvolvedores humanos e assistentes de Inteligência Artificial a entenderem a arquitetura, estrutura de arquivos, sistema de estilos e salvaguardas desta extensão do SGP.

---

## 📂 Estrutura Arquitetural do Projeto

Abaixo está o mapeamento dos principais diretórios e seus propósitos:

```text
src/
├── content/               # Ponto de entrada do script de conteúdo da extensão (Sidebar)
│   ├── components/        # Componentes compartilhados e de interface global
│   │   ├── index.ts       # Barrel File unificando exportações de componentes
│   │   └── ...
│   ├── hooks/             # Estado isolado e automações organizados em Custom Hooks
│   │   ├── index.ts       # Barrel File unificando exportações de hooks
│   │   ├── useDeveloperMode.ts
│   │   ├── useMigrationQueue.ts
│   │   └── useMigrationAutomation.ts
│   ├── Sidebar.tsx        # Componente principal do painel lateral (Router/Suspense)
│   └── sidebar.css        # Folha de estilo centralizada com tema Catppuccin
├── modules/               # Módulos de fluxo de trabalho carregados de forma assíncrona
│   ├── comodato/          # Fluxo do Módulo de Comodato
│   │   └── ComodatoModule.tsx
│   └── migracao/          # Fluxo do Módulo de Migração
│   │   └── MigrationModule.tsx
├── lib/                   # Utilitários de baixo nível (DOM, armazenamento, APIs)
└── types/                 # Interfaces e declarações de tipos TypeScript
```

---

## ⚡ 1. Arquitetura de Divisão de Código (Lazy Loading)

Para manter o script de conteúdo o mais leve e ágil possível no carregamento inicial da página do SGP, a extensão divide sua lógica pesada em pedaços dinâmicos (chunks).

### Como Funciona no Código (`Sidebar.tsx`):
Tanto o **Comodato** quanto a **Migração** são importados dinamicamente via `React.lazy`:

```typescript
const LazyComodatoModule = React.lazy(() => import('../modules/comodato/ComodatoModule').then(m => ({ default: m.ComodatoModule })));
const LazyMigrationModule = React.lazy(() => import('../modules/migracao/MigrationModule').then(m => ({ default: m.MigrationModule })));
```

Eles são renderizados dentro de um `<React.Suspense>` baseado no estado do `workMode`:
```typescript
{workMode === 'migration' && (
  <React.Suspense fallback={<div className="sgp-loading-fallback">Carregando Módulo de Migração...</div>}>
    <LazyMigrationModule {...props} />
  </React.Suspense>
)}
```

> [!IMPORTANT]
> **Dica para reparos/novos módulos**:
> Sempre que criar um novo fluxo complexo, coloque-o sob um subdiretório dentro de `src/modules/` e carregue-o dinamicamente usando `React.lazy` para evitar inchar a carga principal do script.

---

## 🔒 2. Mecanismos de Segurança e Salvaguardas

### Salvaguarda de Host de Origem vs Destino (`isDestino`)
Para evitar erros humanos graves (como tentar buscar contratos ou iniciar fluxos de migração no servidor de destino incorreto), a extensão implementa uma verificação de host activa:

```typescript
const isDestino = window.location.host.includes("53");
```

- **SGP .35 (Origem)**: Servidor onde os dados do cliente são coletados, contratos são cancelados e logins alterados.
- **SGP .53 (Destino)**: Servidor onde o cliente é ativado, IPs fixados e a ONU provisionada.

#### Comportamento da Salvaguarda no `MigrationModule.tsx`:
Se o usuário estiver no **SGP .53** e o status do fluxo for `idle` (ocioso), o sistema bloqueia a interface de busca de contratos e a fila, renderizando uma mensagem amigável:

```typescript
{data.status === 'idle' && (
  isDestino ? (
    <div className="sgp-card sgp-card-waiting-start animate-fade" style={{ borderColor: 'var(--sgp-error, #f38ba8)' }}>
      <div className="sgp-card-title sgp-card-waiting-title" style={{ color: 'var(--sgp-error, #f38ba8)' }}>⚠️ MÓDULO DE MIGRAÇÃO</div>
      <p className="sgp-card-waiting-desc">
        Você está no servidor de destino SGP .53. Para iniciar o fluxo de uma nova migração...
      </p>
    </div>
  ) : (
    // Renderiza a Busca de Contrato e Fila normais no .35
  )
)}
```

---

## 📊 3. Gerenciamento de Filas em Lote

As filas de execução por lote são globais e estão disponíveis para todos os usuários tanto no módulo de **Migração** quanto no de **Comodato**.
- **Migração**: Permite percorrer uma lista sequencial de IDs de contratos no SGP .35, automatizando as trocas e facilitando a transição.
- **Comodato**: Facilita o lançamento e preenchimento de saídas de comodato de equipamentos em lote.

---

## 🎨 4. Sistema de Design e Estilização (Catppuccin Mocha)

Todos os estilos inline estáticos foram extraídos para folhas de estilo dedicadas, com destaque para [src/content/sidebar.css](file:///d:/GitHub/extensao-migracao/src/content/sidebar.css) and [src/App.css](file:///d:/GitHub/extensao-migracao/src/App.css).

### Paleta de Cores HSL (Catppuccin Mocha):
```css
:root {
  --sgp-bg-base: #1e1e2e;      /* Fundo principal da Sidebar */
  --sgp-bg-mantle: #181825;    /* Fundo secundário / Cabeçalhos */
  --sgp-accent: #89b4fa;       /* Cor de Destaque / Azul */
  --sgp-success: #a6e3a1;      /* Sucesso / Verde */
  --sgp-warning: #f9e2af;      /* Alertas / Amarelo */
  --sgp-error: #f38ba8;        /* Erros / Vermelho */
  --sgp-text: #cdd6f4;         /* Texto principal */
  --sgp-text-muted: #a6adc8;   /* Subtextos */
}
```

---

## ⚙️ 5. Como Compilar e Validar Alterações

Antes de enviar ou testar qualquer alteração, certifique-se de validar os tipos TypeScript e rodar o empacotador Vite:

```powershell
# Compila e gera a pasta /dist
npm run build
```

O comando acima executará `tsc -b` (verificação estrita de tipos do TypeScript) seguido pelo `vite build`. Ambos os módulos dinâmicos devem ser divididos em chunks independentes na saída do terminal:

- `dist/assets/ComodatoModule-[hash].js` (~16.9 kB)
- `dist/assets/MigrationModule-[hash].js` (~25.9 kB)

---

## 🤖 Guia Prático para A.I. Coding Assistants

Se você é uma I.A. trabalhando nesta extensão, observe as seguintes diretrizes estritas:
1. **Tipagem Estrita**: Nunca contorne o compilador com tipos `any` a menos que seja estritamente inevitável para APIs legadas do Chrome.
2. **Sem Estilos Inline**: Nunca adicione novos atributos `style={{ ... }}` em tags JSX. Em vez disso, declare novas classes reutilizáveis no arquivo `sidebar.css`.
3. **Preservação de Estado**: Toda a lógica de estado global é mantida no `Sidebar.tsx` através dos hooks customizados (`useMigrationQueue`, `useMigrationAutomation`). Os componentes em `src/modules/` devem se alimentar por props tipadas, recomputando apenas estados de interface locais (como passos de andamento e classes CSS).
