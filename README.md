# 🛰️ SGP Migration Automator

**SGP Migration Automator** é uma ferramenta robusta desenvolvida para acelerar e garantir a integridade da migração de clientes entre servidores SGP. Ela automatiza tarefas repetitivas, reduz o erro humano e proporciona uma interface moderna e intuitiva para o operador.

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

1.  Clone este repositório.
2.  Instale as dependências:
    ```bash
    npm install
    ```
3.  Inicie o servidor de desenvolvimento:
    ```bash
    npm run dev
    ```
4.  No Google Chrome:
    - Acesse `chrome://extensions/`
    - Ative o **Modo do desenvolvedor** (canto superior direito).
    - Clique em **Carregar sem compactação** e selecione a pasta `dist` gerada no projeto.

## 📝 Notas de Versão v1.0.0

- ✨ Nova animação de título "Auto Mode" RGB Suave.
- 🛠️ Correção de Loop na visualização de dados coletados.
- 🕒 Delay de 400ms para descadastro seguro no Fiberhome.
- 🛰️ Suporte a busca automática via parâmetro URL `?ext_search_login=`.

---
Dúvidas ou sugestões? Consulte o arquivo `claude.md` para detalhes técnicos da arquitetura.
