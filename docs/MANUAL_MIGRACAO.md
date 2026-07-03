# 📘 Documentação de Apoio — Migração do SGP & Extensão Nexus SGP

> Documento destinado ao colaborador responsável por dar continuidade ao processo de migração do SGP durante o período de férias.

---

# 🎯 Visão Geral

A migração consiste em transferir clientes do sistema antigo (SGP `.35`) para o novo sistema (SGP `.53`), garantindo a integridade de todas as informações contratuais, técnicas e financeiras, possibilitando a correta geração de faturamento sem inconsistências.

A maior parte desse fluxo é automatizada pela extensão **Nexus SGP** (instalada no navegador). No entanto, validações e decisões críticas ainda exigem intervenção humana e alinhamento próximo com o Financeiro.

---

# 🔄 Fluxo Geral de Trabalho

```mermaid
graph TD
    A[Selecionar Cliente no SGP Antigo .35] --> B{Plano Elegível?}
    B -- Não --> C[Registrar na Planilha e Pular]
    B -- Sim --> D{Cliente Online?}
    D -- Não --> E[Ignorar / Não Forçar Migração]
    D -- Sim --> F{Qual a Planilha / Lote?}

    F -- Planilha 300 Mega --> G[Lançar SVAs e Mudar Plano no SGP .35]
    G --> H[Executar Migração via Extensão]

    F -- Planilha 600 Mega --> H

    H --> I[Verificar na Migração se SVA e Plano 600/920 Fidelidade estão OK]
    I --> J[Registrar como Concluído na Planilha]
    J --> K[Prosseguir para o Próximo Lote]
```

_Nota: Não é necessário aguardar a geração do boleto ou acionar a Carol manualmente a cada cliente. Ela realiza a conferência e emissão diretamente através da planilha de controle onde você registrará como concluído._

---

# ⚙️ Recursos e Atalhos da Extensão Nexus SGP

Para otimizar o seu fluxo diário, utilize os recursos integrados da extensão:

### ⌨️ Atalhos de Teclado Rápidos

- **Teclas `1` a `9`**: Clicam diretamente nos botões das etapas (steps) correspondentes no painel lateral (Shadow DOM), acelerando a navegação manual sem precisar mover o mouse até o painel.

### 🛡️ Modo Simulação (SAFE)

- **O que é**: Permite rodar e testar todos os passos da migração sem salvar alterações ou realizar escritas destrutivas nos bancos de dados do SGP.
- **Como ativar**: Abra o painel da extensão, vá em **Geral** e marque **Modo Simulação (SAFE)**. Use-o para validar logins e ONU antes de aplicar de fato.

### 💾 Backup Automático e Recuperação de Dados

- **Backup de Segurança**: A extensão salva automaticamente o progresso e dados sob a chave `sgp_migration_backup_{searchContractId}` a cada alteração.
- **Menu "Mostrar Dados"**: Caso ocorra uma queda de energia ou fechamento acidental da aba, clique no botão **"Mostrar Dados"** no painel da extensão para recuperar as senhas, logins e ONU coletados.

### ⏳ Estabilidade de Escrita (OLTs Fiberhome)

- A extensão possui um delay interno automático de **400ms** antes de qualquer operação de gravação em OLTs Fiberhome para evitar timeouts. Evite cliques duplos rápidos para não sobrecarregar as requisições.

---

# 📋 Boas Práticas Operacionais

## 👥 Alinhamento com o Financeiro (Carol)

- **Lotes de Trabalho**: Realize as migrações em pequenos lotes de **5 clientes por vez**.
- **Limite Diário**: Evite deixar mais de **30 boletos pendentes até as 17:00**.
- A responsável pela geração dos boletos (Carol/Financeiro) trabalha até as **18:00**, portanto respeitar este limite evita gargalos ao final do expediente.
- **Importante**: Sempre avise e confirme a capacidade de processamento do Financeiro antes de iniciar novos lotes.

---

## ⚡ Verificação dos Planos Elegíveis

Atualmente, apenas os seguintes planos devem ser migrados:

| Plano        | Categoria      | Observação / Ação Requerida                                                                                                                                                                            |
| :----------- | :------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **600 Mega** | Residencial    | Elegível. Seguir fluxo padrão.                                                                                                                                                                         |
| **920 Mega** | Residencial    | Elegível. Seguir fluxo padrão.                                                                                                                                                                         |
| **300 Mega** | Antigo / Misto | **Atenção:** Verificar o endereço para confirmar se não se trata de uma **loja / cliente comercial**. Caso seja empresa, registre na planilha e **não prossiga** sem validação expressa da supervisão. |

---

## 🔌 Clientes Offline

- **Regra de Ouro**: Realize a migração **apenas de clientes ativos e online**.
- A extensão bloqueia ou emite avisos automaticamente ao detectar que o cliente está offline.
- **⚠️ Não force a migração de clientes offline** sob nenhuma circunstância.

---

# 📚 Lançamento de SVA (Serviços de Valor Adicionado) e Controle de Planilhas

A operação é dividida em **duas planilhas de controle** com dinâmicas diferentes para o lançamento de SVAs:

1. **Planilha de 600 Mega**:
   - Os SVAs e planos já foram previamente lançados e estruturados. O foco é prosseguir diretamente com o fluxo de migração.
2. **Planilha de 300 Mega**:
   - **Fluxo obrigatório**: Primeiro realiza-se o lançamento do SVA e a alteração do plano no sistema antigo, e **só depois** inicia-se a migração do cliente.

---

## 🔍 Verificação Obrigatória no Meio da Migração

> [!IMPORTANT] Independentemente da planilha que estiver utilizando (600 Mega ou 300 Mega), **é obrigatório verificar durante o próprio processo de migração** se os SVAs foram efetivamente lançados e se o plano contratado está com a nomenclatura correta:
>
> - **600 Mega Fidelidade**
> - **920 Mega Fidelidade**
>
> Caso identifique divergências no nome do plano ou ausência de algum SVA no contrato, corrija antes de concluir a migração.

---

## Ordem do Lançamento de SVA (Se feito manualmente)

_A extensão executa este ordenamento de forma automática. Caso precise intervir manualmente, siga estritamente a ordem abaixo:_

### 📦 Plano 600 Mega

1. E-Book Skeelo
2. Audiobook Skeelo
3. News+

### 📦 Plano 920 Mega

1. E-Book Skeelo
2. Audiobook Skeelo
3. Minibook Skeelo
4. ComicBook
5. News+

---

# 🔍 Solução de Problemas (Troubleshooting)

## ❌ 1. Cliente Não Encontrado no SGP Novo (.53) ou Pendências de Cadastro

> [!IMPORTANT] Este problema costuma ocorrer principalmente com contratos de IDs **21000 para cima**. Siga os passos de acordo com o cenário identificado:

### Cenário A: Troca de Titularidade não Concluída/Pendente

- **O que ocorre**: O cliente realizou a troca de titularidade recentemente no sistema antigo, mas esta alteração não foi replicada para o sistema novo `.53`.
- **Como proceder**:
  1. Identifique no SGP antigo qual colaborador realizou a troca de titularidade.
  2. Solicite imediatamente que o setor responsável ou o próprio colaborador realize a troca de titularidade no sistema novo `.53`.
  3. **Caso de divergência apenas no login PPPoE**:
     - Compare atentamente os endereços no SGP antigo e no novo.
     - Verifique os termos do contrato ativo.
     - Realize a alteração do login PPPoE manualmente no SGP novo `.53` para adequar ao cadastro correto.

### Cenário B: Cliente Inexistente no SGP Novo

- **O que ocorre**: O cadastro do cliente simplesmente não foi importado ou gerado no sistema novo `.53`.
- **Como proceder**:
  1. Gere manualmente o cadastro do novo cliente no SGP `.53` utilizando os dados exatos contidos no SGP antigo `.35`.
  2. Encaminhe uma solicitação imediata para a **Carol (Financeiro)** para que ela vincule e crie o contrato correspondente para esse cliente no novo sistema.
  3. Não dê andamento à migração física/lógica da ONU até que o contrato seja criado.

---

## ⚠️ 2. Outras Falhas e Ocorrências Comuns

### 🔴 O Financeiro informa que o cliente não existe no novo sistema (durante a geração do boleto)

- **Causa**: Falha durante a etapa de ativação ou migração concluída com status incorreto.
- **Solução**: Refaça a migração do cliente pela extensão, garantindo que o passo de ativação no SGP novo (`activate_client`) seja totalmente concluído.

### 🔴 Falha de Conexão ou Perda de Tela no Meio do Processo

- **Solução**:
  1. Verifique primeiro o menu **"Mostrar Dados"** no painel da extensão.
  2. Se as informações não estiverem salvas ali, consulte a planilha de **Backup Senhas** para resgatar logins e credenciais.

### 🔴 Cliente com boleto emitido pelo Comercial

- **Sintoma**: O Financeiro informa que o Comercial já faturou o cliente diretamente.
- **Solução**:
  - **Retorne** o cliente para o estado cadastral anterior à migração no SGP antigo se necessário.
  - Registre o caso detalhadamente na planilha de controle.
  - **Interrompa** a migração desse cliente até receber novas instruções.

### 🔴 Clientes Offline Detectados

- **Sintoma**: A extensão exibe aviso de cliente offline.
- **Solução**: Não force a migração. Registre na planilha como offline e passe para o próximo cliente.

### 🔴 OLTs Fiberhome com lentidão

- **Sintoma**: Cliques não registram ou dão timeout.
- **Explicação**: A extensão aplica um delay seguro de 400ms para evitar travamentos. Aguarde a confirmação de cada comando sem realizar cliques sucessivos.

### 🔴 Migração de Plano Não Replicada para o SGP Novo (.53)

- **Sintoma**: O cliente teve uma migração de velocidade realizada anteriormente (ex.: **60 Mega → 600 Mega**), porém essa alteração não foi refletida no SGP novo (`.53`). Ao iniciar a migração, o contrato no `.53` permanece com o plano antigo.

- **Solução**:
  - Confirme que o plano no SGP `.53` realmente está desatualizado.
  - Caso confirmado, siga o **mesmo procedimento utilizado para os clientes da planilha de 300 Mega**:
    1. Realize o lançamento dos SVAs no SGP antigo (`.35`), respeitando a ordem correta.
    2. Efetue a alteração do plano no SGP antigo, se necessário.
    3. Execute a migração normalmente pela extensão **Nexus SGP**.
    4. Durante a migração, verifique se o contrato no SGP `.53` ficou com o plano correto (**600 Mega Fidelidade** ou **920 Mega Fidelidade**) e se todos os SVAs foram aplicados.

- **Observação**: Esse cenário normalmente ocorre quando uma migração de plano foi realizada apenas no SGP antigo e a atualização não foi replicada para o SGP novo (`.53`). Nesses casos, trate o cliente exatamente como um cliente da **planilha de 300 Mega**.

---

# 📝 Registro de Exceções

Qualquer desvio do fluxo padrão deve ser minuciosamente documentado na planilha de controle. Certifique-se de registrar:

- Clientes comerciais/lojas identificados sob o plano de 300 Mega (não migrar sem aval).
- Clientes não localizados e que exigiram criação de cadastro e solicitação de contrato para a Carol.
- Trocas de titularidade resolvidas manualmente.
- Clientes retornados devido a boletos emitidos pelo Comercial.
- Casos onde a migração precisou ser refeita.
