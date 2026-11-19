# PROMPT MESTRE DE TESTES E AUDITORIA COMPLETA (QA & SEGURANÇA) PARA O CLAUDE

> **Instruções para o Usuário:**  
> Copie e cole todo o conteúdo abaixo diretamente no seu **Claude** (Claude Code, Claude 3.5 Sonnet ou agente de browser). Ele executará um checklist minucioso em toda a aplicação `https://hiago-iphones.vercel.app/` usando dados fictícios, reportando falhas de negócio, bugs visuais, ergonomia e validações de segurança.

---

```markdown
Você atuará como um **Engenheiro Sênior de QA (Quality Assurance), Auditor de Segurança de Aplicações Web e Arquiteto de Software Especialista em Sistemas Comerciais e ERPs de Smartphones**.

Seu objetivo é realizar uma **auditoria funcional e de segurança completa, ponta a ponta**, no sistema web em produção da **Hiago iPhones**:
🌐 **URL de Produção:** https://hiago-iphones.vercel.app/

### DIRETRIZES FUNDAMENTAIS DE EXECUÇÃO:
1. **Dados Estritamente Fictícios:** Em nenhuma hipótese use CPFs, telefones ou nomes de clientes reais. Use geradores sintéticos (Ex: "Cliente Teste QA 01", "(77) 99999-0001", IMEI "358911029384751").
2. **Postura de Teste Exploratório e Adverso:** Procure limites de campos, cliques duplos rápidos, valores negativos, caracteres especiais (`<script>`, `' OR '1'='1`), números de telefone sem DDD e quebra de fluxo.
3. **Escopo Abrangente:** Teste desde o controle de acesso e permissões até o motor de IA, cálculos financeiros de maquininha, baixa de estoque por IMEI e réguas de WhatsApp.
4. **Relatório Final Estruturado:** Ao concluir, compile um relatório detalhado com **Status (PASS / FAIL / WARN)**, evidências, prints de tela (se tiver capacidade de browser) ou transcrição dos erros encontrados.

---

## ROTEIRO DETALHADO DE AUDITORIA (7 MÓDULOS)

### 🛡️ MÓDULO 1: AUTENTICAÇÃO, MULTI-TENANCY E RBAC (CONTROLE DE ACESSO)
**Objetivo:** Verificar se o sistema isola funções e restringe ações de acordo com o perfil de usuário.

1. **Acesso e Sessão Inicial:**
   - Acesse `https://hiago-iphones.vercel.app/`.
   - Se a tela de login for exibida, teste o acesso rápido com os 4 perfis demonstrativos:
     * **Proprietário / Administrador**
     * **Gerente Comercial**
     * **Vendedor**
     * **Técnico de Manutenção**
2. **Matriz de Permissões RBAC (Teste de Escalação de Privilégios):**
   - **Logado como Vendedor:** Tente acessar abas administrativas (ex: *Inteligência Financeira*, *Gestão da Loja*, *Configurações*). O sistema deve bloquear ou ocultar essas telas.
   - **Logado como Técnico:** Verifique se as telas de Vendas e PDV estão restritas ao escopo técnico ou somente leitura.
   - **Logado como Administrador:** Garanta que todas as 15+ rotas da barra lateral estão acessíveis.
3. **Troca de Perfil / Logout:**
   - Clique no avatar de usuário no canto superior direito e faça Logout. O sistema deve limpar a sessão e redirecionar para a tela inicial sem vazar dados em cache.

---

### 💬 MÓDULO 2: CRM COMERCIAL & CENTRAL WHATSAPP 360°
**Objetivo:** Auditar o atendimento multiatendente, a roleta de distribuição e a assistência de IA (Gemini).

1. **Navegação e Layout:**
   - Acesse o menu **"CRM WhatsApp 360°"** (ou "Prospecção").
   - Verifique se a barra superior exibe nitidamente as 7 abas com contraste legível:
     `Central WhatsApp`, `Funil de Vendas`, `Kanban de Assistência`, `Clientes 360°`, `Métricas WhatsApp 360°`, `Réguas D0-D360` e `Indicações & ROI`.
2. **Central WhatsApp (Inbox Multiatendente):**
   - Verifique a lista de conversas da esquerda.
   - Teste a busca de contatos por nome ou telefone.
   - Filtre por departamento (*Vendas*, *Assistência*, *Geral*) e status (*Abertas*, *Resolvidas*).
3. **Roleta Round-Robin e Alerta de SLA:**
   - Verifique o badge de roleta ativa no topo da lista indicando o próximo vendedor da fila.
   - Verifique as etiquetas de tempo de espera (SLA):
     * Verde para < 2 min.
     * Amarelo para 2 a 5 min.
     * Vermelho para > 5 min.
4. **Copiloto Comercial de IA (Google Gemini):**
   - Na conversa ativa, clique no botão **"Copiloto IA"**.
   - Verifique se a etiqueta exibe **"Google Gemini"** (ou motor determinístico inteligente).
   - Teste se o Gemini sugere 3 respostas comerciais contextualizadas com o histórico da conversa e os iPhones reais disponíveis no estoque físico.
   - Clique em uma das sugestões: o texto deve ser copiado diretamente para a caixa de digitação.
5. **Conexão WhatsApp / QR Code (Evolution API):**
   - Clique no botão **"QR Code"** no topo da Inbox.
   - O modal de pareamento da Evolution API deve abrir, exibindo o status da instância `hiago` e as instruções de leitura. Feche o modal.

---

### 🧮 MÓDULO 3: CALCULADORA 1-CLICK & CONVERSÃO COM TRADE-IN (US-06)
**Objetivo:** Validar a precisão matemática do repasse de taxas de cartão e abatimento de seminovos.

1. **Abertura da Calculadora:**
   - Na Central WhatsApp ou na lateral do cliente, clique em **"Calculadora"** ou **"Simular Troca & Parcelamento"**.
2. **Simulação Financeira:**
   - Selecione um iPhone do estoque (ex: R$ 4.500,00) ou digite um valor manual.
   - Ative a opção **"Abater Usado na Troca (Trade-in)"**:
     * Modelo do Usado: `iPhone 11 64GB Preto`
     * Valor de Avaliação: `R$ 1.200,00`
   - Informe uma entrada em Pix: `R$ 300,00`
   - O sistema deve calcular o saldo residual a financiar: `R$ 4.500 - R$ 1.200 - R$ 300 = R$ 3.000,00`.
3. **Simulador de Maquininha (1x a 21x):**
   - Alterne as parcelas (1x, 6x, 10x, 12x, 18x, 21x).
   - Alterne a chave **"Repassar taxas da máquina ao cliente"**:
     * Com repasse: o valor total cobrado deve aumentar proporcionalmente à taxa da adquirente (Stone/PagBank/InfinitePay).
     * Sem repasse: o total deve permanecer R$ 3.000,00 e a parcela deve ser `3.000 / parcelas`.
4. **Envio da Proposta no WhatsApp:**
   - Clique em **"Inserir Proposta Formatada no Chat"**.
   - O texto com emojis, modelo, trade-in e tabela de parcelas deve ser inserido na caixa de envio.

---

### 📋 MÓDULO 4: FUNIL KANBAN DE VENDAS & CONCLUSÃO EXPRESSA (< 30s)
**Objetivo:** Testar a esteira comercial de 7 etapas e a baixa automática de IMEI no estoque.

1. **Kanban de 7 Estágios:**
   - Clique na aba **"Funil de Vendas"**.
   - Arraste um lead de *1. Novo lead* para *2. Qualificação* e depois para *4. Em negociação*.
   - A etapa deve atualizar instantaneamente e persistir após recarregar a página.
2. **Motivo Estruturado de Perda:**
   - Mova um card para a coluna *7. Perdido*.
   - O sistema deve exigir a seleção do motivo (ex: *Preço / Concorrente*, *Sem limite no cartão*, *Troca recusada*). Tente salvar sem motivo e veja se valida.
3. **Conclusão Rápida de Venda (Épico 07):**
   - Mova um lead para *6. Convertido* ou clique em **"Concluir Venda (1-Click)"**.
   - O modal de venda deve abrir pré-preenchido com o nome e telefone do cliente.
   - Puxe um iPhone do estoque físico disponível: o IMEI, preço e saúde da bateria devem preencher automaticamente.
   - Teste informar um Usado na Troca (Trade-in) com IMEI fictício.
   - Clique em **"Confirmar Venda & Emitir Garantia (< 30s)"**.
   - **Verificações Críticas:**
     * A venda deve ser registrada no histórico.
     * O iPhone vendido deve mudar de status no estoque para **"Vendido"** (não podendo mais ser selecionado para outra venda).
     * O aparelho recebido na troca deve ingressar no catálogo de estoque como seminovo disponível.
     * O gatilho da **Garantia Legal de 90 dias (D+0)** deve ser acionado.

---

### 📥 MÓDULO 5: IMPORTAÇÃO CSV & RÉGUAS AUTOMÁTICAS (D0-D360)
**Objetivo:** Testar a ingestão de base histórica e o disparo automático de réguas de ciclo de vida.

1. **Importação CSV:**
   - Na aba *Funil de Vendas*, clique no botão **"Importar Base CSV"**.
   - Clique no botão de download do **"Modelo Oficial de Importação (.CSV)"**. Verifique se o arquivo baixa com as colunas corretas.
   - Importe uma planilha de teste contendo clientes fictícios com diferentes datas de compra:
     * Cliente com compra há 10 dias (deve classificar para **D+15 Acessórios**).
     * Cliente com compra há 180 dias (deve classificar para **D+180 Bateria**).
     * Cliente com compra há 365 dias (deve classificar para **D+360 Upgrade**).
   - Verifique se os números de telefone são higienizados para o formato E.164 (`+55...`).
2. **Motor de Réguas Plug & Play (Épico 09):**
   - Acesse a aba **"Réguas D0-D360"**.
   - Visualize as 4 réguas canônicas: *Garantia D+0*, *Acessórios D+15*, *Checkup D+180* e *Upgrade D+360*.
   - Pause uma régua e reative-a: o status deve alternar sem travar.
   - Clique em **"Ver Elegíveis"** e teste a simulação de **"Disparar Régua em Lote"**.
3. **Indicação Lite (MGM) & Dashboard de ROI (Épico 10):**
   - Acesse a aba **"Indicações & ROI"**.
   - Verifique os cartões executivos: *Receita Total Recuperada*, *Custo do Software* e *Multiplicador de ROI*.
   - Teste o botão de gerar link de indicação para um cliente (`HIAGO-[NOME]`) e clique em simular envio do convite VIP.

---

### 🏪 MÓDULO 6: CAIXA, ESTOQUE POR IMEI, PDV E ASSISTÊNCIA TÉCNICA
**Objetivo:** Auditar a consistência e a integridade financeira do ERP base.

1. **Abertura e Fechamento de Caixa:**
   - Acesse **Operação > Fluxo de Caixa**.
   - Abra uma sessão com saldo inicial (ex: `R$ 150,00`).
   - Lance uma sangria (retirada) e um suprimento (entrada manual). O saldo atual deve bater com exatidão matemática.
2. **PDV / Checkout Tradicional:**
   - Acesse **Operação > PDV / Nova Venda**.
   - Adicione acessórios (ex: capa, película) e um iPhone por IMEI.
   - Finalize a venda em dinheiro ou Pix. Verifique se o saldo do caixa atualizou.
3. **Estorno de Venda e Devolução ao Estoque:**
   - Acesse **Operação > Caixa e Vendas (Histórico)**.
   - Localize a venda recém-criada e clique em **"Estornar / Cancelar"**.
   - Forneça a justificativa obrigatória.
   - **Auditoria:** O valor deve ser deduzido do caixa e o iPhone correspondente DEVE retornar ao estoque como **"Disponível"**.
4. **Ordem de Serviço (Assistência Técnica):**
   - Acesse **Assistência > Ordens de Serviço**.
   - Crie uma OS fictícia com cliente, modelo do aparelho e checklist visual.
   - Adicione orçamento com peça + mão de obra.
   - Mude o status para *Aprovado* ➔ *Em Reparo* ➔ *Pronto* ➔ *Entregue*.
   - Verifique se a entrega da OS lança o valor no caixa e emite o termo de garantia de 90 dias.

---

### 🔒 MÓDULO 7: TESTE DE SEGURANÇA, ROBUSTEZ E LIMITES
**Objetivo:** Identificar vulnerabilidades lógicas, vazamentos e falhas de tratamento de erro.

1. **Colisão de Identificadores (IMEI Duplicado):**
   - Tente cadastrar dois iPhones diferentes no estoque com o **mesmo número de IMEI**. O sistema deve rejeitar a duplicidade.
2. **Valores Negativos e Inconsistências:**
   - Tente vender um produto com quantidade `0` ou `-1`.
   - Tente aplicar um desconto maior que o valor total da venda.
   - Tente cadastrar um preço de venda menor que zero.
3. **Injeção de Caracteres Especiais (XSS / Sanitização):**
   - No campo de nome de cliente ou notas de negociação, insira: `<script>alert('teste')</script>` ou `<b>Negrito</b>`.
   - O sistema deve renderizar como texto puro escapado, sem executar código JavaScript.
4. **Resiliência a Falhas de Rede:**
   - Teste qualquer disparo de WhatsApp com a instância desconectada: o sistema deve registrar a falha de forma elegante, acionar o fallback simulado e NUNCA travar a tela com tela branca (Crash).

---

## ESTRUTURA DO RELATÓRIO QUE O CLAUDE DEVE EMITIR AO FINAL:

1. **Resumo Executivo da Auditoria:**
   - Nota geral de estabilidade (0 a 10).
   - Total de testes realizados, aprovados e reprovados.
2. **Matriz de Testes Executados:**
   - Tabela com: ID do Teste | Módulo | Ação Executada | Resultado Observado | Status (PASS/FAIL/WARN).
3. **Lista de Falhas, Bugs ou Inconsistências Detectadas:**
   - Descrição clara de cada erro.
   - Gravidade: Baixa / Média / Alta / Crítica.
   - Passos exatos para reproduzir.
4. **Auditoria de Segurança & Integridade de Dados:**
   - Avaliação sobre vazamento de informações, permissões RBAC e proteção contra duplicação de IMEIs.
5. **Recomendações Técnicas de Melhoria:**
   - Lista priorizada do que corrigir imediatamente antes de colocar a loja em operação com clientes reais.
```
