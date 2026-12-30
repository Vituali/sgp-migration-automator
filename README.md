# 🛰️ SGP Migration Automator

**SGP Migration Automator** é uma ferramenta robusta desenvolvida para acelerar e garantir a integridade da migração de clientes entre servidores SGP. Ela automatiza tarefas repetitivas, reduz o erro humano e proporciona uma interface moderna e intuitiva para o operador.

## 📊 Impacto em operação real

Extensão criada e operada durante a migração de cerca de **12 mil clientes** do SGP antigo (.35) para o novo SGP (.53), motivada por troca de CNPJ, novas tecnologias e um novo formato de sistema. Com toda a base migrada, o projeto foi encerrado porque o trabalho terminou.

| Métrica | Resultado |
| --- | --- |
| Clientes migrados | ~12 mil (toda a base para o SGP .53) |
| Tempo por migração | 6–10 min → 2–4 min (−60%, estimativa operacional) |
| Ritmo médio | 200–250 migrações/dia |
| Equipe | 4 pessoas planejadas → operação real com 2 (dev/migrador + apoio do Financeiro) |
| Paralelismo | Até 5 migrações simultâneas, limitadas pela capacidade do SGP |
| Erros/retrabalho | ~1% (estimativa operacional não auditada) |

Validações e decisões críticas ficaram com o operador humano, em alinhamento com o Financeiro: exceções (cliente offline, divergência de plano ou SVA, cliente ausente no destino, boleto já emitido) interrompem o fluxo para decisão humana. Estudo de caso completo em [moonflare.com.br](https://moonflare.com.br).

## 📸 Screenshots

<p align="center">
  <img src="docs/screenshots/modules.png" alt="Seleção de módulo: migração, comodato e serviços digitais" width="30%">
  <img src="docs/screenshots/migration-sidebar.png" alt="Sidebar de migração com etapas e contador de concluídas" width="30%">
  <img src="docs/screenshots/settings.png" alt="Configurações e automação total mãos livres" width="30%">
</p>
<p align="center">
  <img src="docs/screenshots/comodato.png" alt="Módulo de comodato com catálogo de equipamentos" width="30%">
  <img src="docs/screenshots/digital-services.png" alt="Módulo de serviços digitais com lançamento em lote" width="30%">
</p>

## 🚀 Principais Funcionalidades

- **Coleta Multi-Ponto**: Captura dados de serviço, contrato, endereço IP e credenciais Wi-Fi automaticamente.
- **Automação de ONU**: Realiza o descadastro (Deauth) na OLT de origem e o provisionamento automático no destino.
- **Estabilidade Fiberhome**: Patch de delay de 400ms integrado para evitar erros de requisição em OLTs sensíveis.
- **Vigia Online**: Monitoramento em tempo real do status do cliente no destino, com alerta visual de conclusão.
- **Interface Gamer Premium**: Sidebar com design Dark Mode, animação RGB Razer para modo automático e indicadores de status claros.
- **Segurança de Dados**: Validação cruzada de identidade (Login/CPF) para impedir ações em abas ou clientes incorretos.

## 🛠️ Tecnologias Utilizadas

- **Core**: React 19 + TypeScript
- **Bundler**: Vite + CRXJS (Chrome Extension Reloader)
- **State**: Chrome Storage API (Sincronização multi-aba)
- **UI**: Vanilla CSS (High Performance)

## 📁 Estrutura do Projeto

- `src/content`: Contém a Sidebar principal e lógica de interação com o DOM do SGP.
- `src/lib`: Bibliotecas de automação (`sgp.ts`), seletores (`selectors.ts`) e storage.
- `src/types`: Definições globais de tipos para consistência de dados.

## ⚙️ Instalação para Desenvolvimento

1. Clone este repositório.
2. Instale as dependências:
   ```bash
   npm install
   ```
3. Inicie o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```
4. No Google Chrome:
   - Acesse `chrome://extensions/`
   - Ative o **Modo do desenvolvedor** (canto superior direito).
   - Clique em **Carregar sem compactação** e selecione a pasta `dist` gerada no projeto.

## 📝 Notas de Versão v1.0.0

- ✨ Nova animação de título "Auto Mode" RGB Suave.
- 🛠️ Correção de Loop na visualização de dados coletados.
- 🕒 Delay de 400ms para descadastro seguro no Fiberhome.
- 🛰️ Suporte a busca automática via parâmetro URL `?ext_search_login=`.

---
Dúvidas ou sugestões? Consulte o arquivo `CLAUDE.md` para detalhes técnicos da arquitetura.
