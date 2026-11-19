# Auditoria CRM Hiago — Relatório Técnico

**Data:** 19/11/2026 · **Ambiente:** https://hiago-iphones.vercel.app/ (Supabase `bytmvqvydxealupmvlme`, único, produção)
**Código:** `vendasdigital2011/rhcelulares` @ `39fe035` (o bundle publicado corresponde a este commit)
**Autorização:** testes com escrita autorizados pelo dono em 19/11/2026. Dados sintéticos com prefixo `QA_CLAUDE`.

Legenda: ✅ Aprovado · ❌ Falhou · ⛔ Bloqueado · 🔎 Confirmado só no código · ⚪ Não testado

---

## A. Resumo executivo

**Estado geral: NÃO está pronto para lançamento.** O sistema não tem autenticação real e o banco está aberto para qualquer pessoa na internet ler e alterar dados. O módulo de Assistência Técnica não salva nenhuma OS em produção. O núcleo de vendas e estorno melhorou (o estorno transacional funciona), mas ainda é possível vender o mesmo aparelho duas vezes, e caixa e financeiro mostram números diferentes entre módulos.

| Métrica | Qtde |
|---|---|
| Testes na matriz | 45 |
| ✅ Aprovados | 15 |
| ❌ Falharam | 24 |
| ⚠️ Parcial (passou por acaso) | 1 |
| 🔎 Só no código | 1 |
| ⛔ Bloqueados | 4 |
| Bugs P0 | 6 |
| Bugs P1 | 9 |
| Bugs P2/P3 | 8 |

**Principais riscos:** (1) qualquer pessoa vira admin; (2) qualquer pessoa lê e altera o banco e chama o estorno sem login; (3) a chave do WhatsApp (Evolution) está pública; (4) aparelho vendido em duplicidade; (5) OS não são salvas; (6) dados financeiros ficam só no navegador.

---

## B. Matriz de testes executados

| ID | Módulo | Teste | Resultado | Evidência |
|---|---|---|---|---|
| T01 | Auth | Abrir o site sem sessão | ❌ Entra direto como "Hiago (Proprietário)/admin" | `localStorage` vazio → painel admin |
| T02 | Auth | Logout + F5 | ❌ Volta logado como admin | `App.tsx:103` + `getCurrentUser()` retorna admin por padrão |
| T03 | Auth | Tela de login em produção | ❌ Botões "acesso em 1 clique" (Dono/Gerente/Vendedor/Técnico) | Texto "OU ACESSE POR PERFIL RBAC (DEMONSTRAÇÃO)" |
| T04 | Auth | Senha genérica | 🔎 `123456`/`admin` com qualquer e-mail vira admin | Trecho presente no bundle publicado. Não digitei senha em produção |
| T05 | RBAC | Menu do perfil Vendedor | ✅ Menu reduzido, sem botão Estornar | 13 itens |
| T06 | RBAC | Vendedor edita `role` no `localStorage` | ❌ Ganha menu admin completo (25 itens) | Escalada de privilégio pelo próprio navegador |
| T07 | RBAC | Vendedor vê custo dos aparelhos | ❌ "Preço custo / Valor investido" visíveis | P2 |
| T08 | Segurança | Leitura anônima no banco (REST + chave publishable) | ❌ Lê `sales`, `customers`, `cash_*` | Consultei só colunas não pessoais |
| T09 | Segurança | Escrita anônima no banco | ❌ `PATCH customers` 200 OK | Usado só para restaurar o cliente afetado pelo teste |
| T10 | Segurança | RPC de estorno chamada por anônimo | ❌ `cancel_sale_transaction` 200 OK | Executada só em venda QA |
| T11 | Segurança | XSS em nome de cliente | ✅ Não executa (React escapa o texto) | `window.__xss` indefinido |
| T12 | Segurança | Chave da Evolution no bundle | ❌ Presente | `EvolutionConnectModal.tsx:15-17` |
| T13 | Produtos | Cadastrar acessório + F5 | ✅ Persistiu (10 un) e gerou movimentação | `QA-CLAUDE-CAP-01` |
| T14 | Produtos | Duplo clique em "Cadastrar" | ✅ Não duplicou | 1 registro |
| T15 | Aparelhos | Validação de IMEI (Luhn) | ✅ IMEI inválido recusado | "IMEI inválido pelo algoritmo" |
| T16 | Aparelhos | Cadastrar aparelho QA | ✅ Persistiu | IMEI `990000000000010` |
| T17 | PDV | Venda aparelho + acessório (PIX) | ✅ Venda VD-2093 criada; aparelho `sold`; capinha 10→9 | Trigger de estoque OK |
| T18 | PDV | Duplo clique em "Finalizar" | ✅ Uma venda só | Proteção por `isSubmitting` |
| T19 | PDV | Venda com telefone vazio | ❌ **Venda creditada a outro cliente** ("Robson") | `customerRepository.ts:111-115`, `phone.ilike.%%` casa com todos |
| T20 | PDV | Validação de celular | ✅ Exige DDD válido e começar com 9 | Usa `confirm()` nativo |
| T21 | Caixa | Venda PIX aparece em "Pix à vista" | ❌ R$ 0,00 | `CashControlView.tsx:63` compara com `'Pix'`, mas o PDV grava `'PIX Instantâneo'` |
| T22 | Caixa | "Vendas do dia" | ❌ Soma vendas de outros dias (R$ 4.420) | `CashControlView.tsx:54` sem filtro de data |
| T23 | Caixa | Extrato da sessão mostra a venda | ❌ Vazio | **2 caixas abertos ao mesmo tempo**; a venda foi lançada no caixa antigo (07/11) |
| T24 | Financeiro | Venda gera lançamento financeiro | ❌ `financial_transactions` 400; gravado só no `localStorage` em conta fictícia "acc-1 Banco Santander" | `financial_accounts` vazia no banco |
| T25 | Dashboard | Receita do dia após a venda | ✅ R$ 1.530 | — |
| T26 | Dashboard × Caixa | "Caixa esperado (Dinheiro+Pix)" | ❌ Dashboard R$ 1.530 × Caixa Pix R$ 0 | Inconsistência entre módulos |
| T27 | Estorno | Estornar VD-2093 pela tela | ✅ Status `cancelled`, aparelho `available`, capinha 9→10 (devolução), 1 saída de caixa, `sale_reversals` gravado, tarefas de pós-venda canceladas | — |
| T28 | Estorno | Duplo clique / segundo estorno | ✅ Bloqueado ("Esta venda já foi estornada") | — |
| T29 | Estorno | LTV do cliente revertido (venda sem telefone) | ❌ Não reverteu | Venda não grava `customer_id` |
| T30 | Estorno | LTV revertido (venda com telefone) | ✅ Voltou para 0 | — |
| T31 | Estorno | Lançamento financeiro revertido | ❌ Saldo de R$ 1.530 continuou no `localStorage` | — |
| T32 | Concorrência | 2 abas vendendo o mesmo IMEI | ⚠️ A 2ª falhou **só porque o número da venda colidiu** (`VD-2094` nas duas abas) | `App.tsx:248` gera `VD-${2092+sales.length}` no navegador |
| T33 | Concorrência | Segunda venda do mesmo IMEI já vendido | ❌ Aceita (2 vendas ativas para o mesmo aparelho) | Nenhuma restrição no banco |
| T34 | Estorno | Estornar a venda duplicada | ❌ Liberou o aparelho (`available`) enquanto outra venda ativa o usa | Mesmo padrão encontrado na VD-2092 |
| T35 | Clientes | Cadastro, e-mail inválido, duplicidade | ✅ E-mail validado; telefone duplicado bloqueado (mesmo com máscara) | — |
| T36 | Clientes | CPF inválido `111.111.111-11` | ❌ Aceito | P2 |
| T37 | Fornecedores | Cadastro com CNPJ sintético | ✅ Persistiu | — |
| T38 | Serviços | Criar serviço + F5 | ❌ Modal fecha como sucesso, mas nada é salvo | Tabela `technical_services` inexistente (404) |
| T39 | OS | Abrir OS | ❌ **Não salva** (`column 'accessories_received' not found`); modal fecha sem erro | Banco tem 0 OS |
| T40 | OS | Ciclo diagnóstico → entrega, peças, garantia | ⛔ Bloqueado por T39 | — |
| T41 | Garantias | Garantia de aparelho/serviço | ⛔ Tabelas `warranties`/`warranty_claims` inexistentes | — |
| T42 | CRM/IA | Gemini, Evolution, mensagens | ⛔ Backend não publicado (`/api/*` devolve `index.html`) | Não enviei mensagens |
| T43 | Comissões | Estorno de comissão paga | ⛔/🔎 Comissões pagas ficam só no `localStorage` | `commissionRepository.ts:232-286` |
| T44 | UI | Responsivo 375px | ❌ Sidebar cobre ~2/3 da tela | — |
| T45 | UI | Tema escuro | ❌ Valores de KPI, modelos e IMEIs quase invisíveis (preto no preto) | Celulares por IMEI / PDV |

---

## C. Relatório de bugs (com causa raiz e correção)

### P0 — Críticos

**SEC-01 · Sem autenticação real** (T01–T04, T06)
- **Arquivos:** `client/src/services/authService.ts` (`getCurrentUser` retorna `DEMO_USERS.admin`; `login` com fallbacks; `quickLoginAs`), `client/src/App.tsx:103`, `client/src/components/auth/LoginView.tsx` (botões demo).
- **Causa:** a sessão é um JSON no `localStorage`. O backend `/api/auth/login` não existe em produção (`vercel.json` reescreve tudo para `index.html`), então sempre cai no fallback local.
- **Correção:** Supabase Auth (`supabase.auth.signInWithPassword`, `onAuthStateChange`), tabela `profiles(id uuid references auth.users, store_id, role)`, remoção de `DEMO_USERS`, do `quickLoginAs` e dos fallbacks. Não carregar nenhum dado antes de existir sessão (hoje o `App` busca 15 tabelas antes do login).
- **Reteste:** navegador anônimo → tela de login, sem chamadas a `/rest/v1`; logout + F5 → continua deslogado; editar `localStorage` não muda o perfil.

**SEC-02 · Banco aberto para anônimos (RLS `USING (true)` + `GRANT anon`)** (T08–T10)
- **Arquivos:** todas as políticas em `docs/*.sql`, por exemplo `supabase_master_migration_v2.sql:256`, `supabase_schema_estoque_vitrine.sql:153-165`, `supabase_schema_crm_leads.sql:75` (`OR tenant_id IS NOT NULL` é sempre verdadeiro) e `supabase_integridade_operacional.sql:385-387`.
- **Correção:** depois do SEC-01, nova migração que (1) remove as políticas `Public access*`, (2) cria políticas `TO authenticated USING (store_id = auth_store_id())`, (3) faz `REVOKE ALL ... FROM anon` e `REVOKE EXECUTE` das RPCs para `anon`, (4) valida o papel dentro das RPCs (estorno só para admin/manager).
- **Reteste:** `curl` com a chave anon em `/rest/v1/customers` → vazio/401; vendedor chamando `cancel_sale_transaction` → erro de permissão.

**SEC-03 · Chave global da Evolution API pública** (T12)
- **Arquivo:** `client/src/components/crm/EvolutionConnectModal.tsx:15-17`.
- **Correção:** **trocar a chave agora** no painel da Evolution. Depois, mover as chamadas para uma Vercel Function ou Supabase Edge Function com a chave em variável de ambiente.

**BUG-01 · Venda dupla do mesmo aparelho e estorno que libera aparelho de outra venda** (T32–T34; dado real: VD-2092)
- **Arquivos:** `client/src/repositories/saleRepository.ts:61-187` (7 escritas não transacionais pelo navegador), `deviceRepository.ts:116-133` (`updateStatus` sem guarda de status), `deviceRepository.ts:205+` (`reserveDeviceForCheckout`: **nunca chamado pela interface**, código morto), `App.tsx:248` (número da venda gerado no navegador), função SQL `cancel_sale_transaction` (devolve o aparelho sem conferir se existe outra venda ativa com o mesmo IMEI).
- **Correção:**
  1. RPC `create_sale_transaction(p_sale jsonb)` em PL/pgSQL: `SELECT ... FROM devices WHERE imei = ... FOR UPDATE`, exige `status='available'`, grava venda + itens + caixa (no caixa aberto **do usuário**) + cliente (por `customer_id`) + financeiro em uma única transação.
  2. Número da venda por `SEQUENCE` no banco.
  3. Índice único parcial: `CREATE UNIQUE INDEX ON sale_items(imei) WHERE item_type='device' AND imei IS NOT NULL` + coluna `active` sincronizada no estorno (ou checagem no RPC).
  4. No estorno, só devolver o aparelho se não houver outra venda ativa com aquele IMEI.
- **Dado a corrigir (autorização separada):** VD-2092 está estornada pela metade desde 12/11. Existe saída de estorno de R$ 2.890 no caixa e o aparelho `355535116747029` voltou para "Disponível", mas a venda segue "Concluída" e não há registro em `sale_reversals`. Isso foi feito pelo código antigo, antes da RPC. **É exatamente o bug relatado de "estorno que continua concluído".** Decidir se a venda deve ser marcada como `cancelled` (o estorno valeu) ou se a saída de caixa deve ser removida e o aparelho voltar a `sold`.

**BUG-02 · Assistência Técnica não salva OS nem serviços** (T38–T41)
- **Causa:** `docs/supabase_schema_assistencia_tecnica.sql` não foi aplicado em produção. Faltam as tabelas `technical_services`, `warranties`, `warranty_claims` e colunas de `service_orders` (ex.: `accessories_received`). Os repositórios engolem o erro: `erpApi.ts createServiceOrderApi` ("mantendo local") e `serviceRepository.ts:165` (devolve 8 serviços hardcoded).
- **Correção:** migração com `CREATE TABLE IF NOT EXISTS` + `ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS ...` para todas as colunas usadas em `serviceOrderRepository.ts`. Remover os fallbacks e mostrar erro ao usuário.
- **Reteste:** abrir OS QA → F5 → OS presente; criar serviço → F5 → presente.

**BUG-03 · Venda sem telefone é creditada a um cliente aleatório** (T19)
- **Arquivo:** `customerRepository.ts:102-158` (`recordPurchase`). `.or(phone.ilike.%${cleanPhone}%,name.ilike.%${name}%)` com telefone vazio vira `phone.ilike.%%`, que casa com todos. Mesmo com telefone, a busca parcial (`%...%`) e por nome também pega o cliente errado. Nome com vírgula ou parênteses quebra o filtro PostgREST.
- **Impacto real no teste:** o LTV e a última compra do cliente "Robson" foram alterados. Restaurei `total_spent` para 0; a `last_purchase_date` ficou 19/11/2026 (valor anterior desconhecido).
- **Correção:** usar `customer_id` selecionado no PDV; sem cliente → "Consumidor Final" sem atualizar ninguém; busca exata por telefone normalizado (`eq`). Gravar `sales.customer_id`.

### P1 — Altos

| ID | Descrição | Arquivo / causa | Correção |
|---|---|---|---|
| BUG-04 | Financeiro e comissões só no `localStorage` (conta fictícia "Banco Santander acc-1"); estorno não reverte | `financialRepository.ts:74-126`, `commissionRepository.ts:64-91, 232-286`; `financial_accounts` vazia; ids não-UUID (`acc-1`, `crule-…`) causam 400 | Persistir no banco com UUID; remover fallbacks; o estorno já trata `financial_transactions`/`commission_records` no SQL |
| BUG-05 | Dois caixas abertos ao mesmo tempo; venda vai para o caixa errado | `saleRepository.ts:150-156` (`.eq('status','open').limit(1)` sem `order`); abertura de caixa não impede outro aberto | Índice único parcial `cash_registers(store_id) WHERE status='open'`; fechar o caixa antigo `60b7dd66…` |
| BUG-06 | Caixa: PIX não contabilizado | `CashControlView.tsx:63` (`=== 'Pix'`) × PDV `'PIX Instantâneo'` | Enum único de formas de pagamento compartilhado |
| BUG-07 | Caixa: "vendas do dia" soma todo o histórico | `CashControlView.tsx:54` | Calcular a partir de `cash_transactions` do `register_id` |
| BUG-08 | Backend não publicado: IA (Gemini) e Evolution via servidor indisponíveis | `vercel.json` só faz o build do client | Vercel Functions (`/api`) ou Supabase Edge Functions |
| BUG-09 | Transação de caixa órfã: R$ 650 em 20/10 sem venda correspondente | Venda apagada sem restrição | `ON DELETE RESTRICT` em `cash_transactions.sale_id`; investigar |
| BUG-10 | Venda não grava `customer_id`; vínculo só por telefone | `saleRepository.ts` payload | Gravar `customer_id` |
| BUG-11 | Fallback para dados demo quando o banco falha | `erpApi.ts:39-49` (`INITIAL_DEVICES`) | Mostrar erro, nunca dados fictícios |
| SEC-04 | Repositório público com chave e prints de WhatsApp | `melhorias.txt`, `WhatsApp Image *.jpeg` | Repositório privado; revisar e remover as imagens |

### P2/P3 — Médios/Baixos
- **UI-01 (P2):** sidebar não recolhe no mobile (375px).
- **UI-02 (P2):** contraste no tema escuro: valores de KPI, nomes de modelos e IMEIs quase invisíveis (Celulares por IMEI, PDV).
- **UI-03 (P2):** em ~970px de largura, o painel direito do PDV e a coluna "Ações" das vendas ficam cortados (precisa rolar na horizontal para achar "Estornar").
- **UI-04 (P3):** identidade inconsistente: topo "Hiago (Proprietário)", rodapé "Robson H. – Gerente Balcão" (hardcoded); `cancelled_by` sempre "Hiago".
- **UI-05 (P3):** "Estoque Celulares 5" com 6 linhas na tabela.
- **VAL-01 (P2):** CPF inválido aceito no cadastro de cliente.
- **VAL-02 (P3):** validações por `confirm()`/`alert()` nativos (bloqueiam automação e não seguem o design system).
- **RBAC-01 (P2):** vendedor vê preço de custo e margem.

---

## D. Auditoria de integridade financeira (resumo)

| Origem | Situação |
|---|---|
| Venda → estoque | ✅ Aparelho e acessório baixados corretamente (trigger SQL) |
| Venda → caixa | ❌ Vai para o caixa aberto errado (2 abertos); PIX não aparece no detalhamento |
| Venda → financeiro | ❌ Só no `localStorage`, em conta fictícia |
| Venda → cliente | ❌ Pode creditar o cliente errado |
| Venda → comissão | ❌ Comissões calculadas no navegador; pagas só no `localStorage` |
| Estorno → venda/estoque/caixa/pós-venda | ✅ Transacional e idempotente (RPC) |
| Estorno → cliente | ⚠️ Só reverte se a venda tiver telefone |
| Estorno → financeiro/comissão | ❌ Não reverte (dados fora do banco) |
| Dashboard × Caixa | ❌ Valores divergentes para o mesmo dia |
| Dados atuais | ❌ VD-2092 estornada pela metade; transação órfã de R$ 650; 2 caixas abertos |

---

## E. Plano de correção para o Antigravity (ordem de execução)

1. **Hoje:** trocar a chave da Evolution (SEC-03); tornar o repositório privado (SEC-04).
2. **Autenticação e RLS** (SEC-01, SEC-02): Supabase Auth + `profiles` + políticas por `store_id` + revogar `anon`. Bloqueia o lançamento.
3. **Schema de produção:** aplicar o schema de assistência com `ADD COLUMN IF NOT EXISTS` (BUG-02); criar `financial_accounts` reais.
4. **Venda transacional** (BUG-01, 03, 05, 10): RPC `create_sale_transaction`, sequência de número, índice único de IMEI ativo, índice único de caixa aberto, `customer_id`.
5. **Persistência** (BUG-04, 11): financeiro e comissões no banco; remover todos os `catch { return local }`.
6. **Cálculos de caixa** (BUG-06, 07): enum de pagamento e cálculo por `register_id`.
7. **Saneamento de dados** (com aprovação do dono): VD-2092, transação de R$ 650, caixa `60b7dd66…`, `last_purchase_date` do cliente Robson.
8. **Backend** (BUG-08) e depois o reteste do CRM/IA.
9. **UI** (UI-01..05, VAL, RBAC-01).

---

## F. Reteste (regressão)

| Bug | Teste |
|---|---|
| SEC-01 | Anônimo → login; logout + F5 → login; editar `localStorage` não altera permissão |
| SEC-02 | REST anônimo → negado; vendedor não executa estorno |
| SEC-03 | Chave antiga rejeitada; bundle sem a chave |
| BUG-01 | 2 abas vendendo o mesmo IMEI → só 1 conclui; estornar uma venda não libera aparelho de outra venda ativa |
| BUG-02 | OS QA aberta → F5 → presente; ciclo completo até entrega com peça e garantia |
| BUG-03 | Venda sem cliente não altera nenhum cliente; venda com cliente atualiza só ele |
| BUG-04 | Venda → lançamento em `financial_transactions`; estorno → `cancelled` e saldo revertido; visível em outro navegador |
| BUG-05 | Abrir segundo caixa → bloqueado |
| BUG-06/07 | Venda PIX aparece em "Pix à vista"; venda de ontem não entra em "vendas do dia" |

---

## G. Registros de teste deixados no banco (`QA_CLAUDE`)

| Tabela | Registro | Estado |
|---|---|---|
| products | `QA-CLAUDE-CAP-01` "QA_CLAUDE Capinha Teste iPhone 13" | ativo, 10 un |
| devices | IMEI `990000000000010` "QA_CLAUDE iPhone 11" | **available (aparece no PDV)** |
| sales | VD-2093, VD-2094, VD-QA-DUP-1 | todas `cancelled` |
| cash_transactions | 3 entradas + 3 estornos dessas vendas (caixa `60b7dd66…`) | saldo líquido 0 |
| customers | "QA_CLAUDE Concorrencia B", "QA_CLAUDE Cliente <img…>" | — |
| suppliers | "QA_CLAUDE Fornecedor Teste Ltda" | — |
| sale_reversals / after_sales_tasks / inventory_movements | registros vinculados às vendas QA | — |

**Alteração em registro existente causada pelo teste:** cliente "Robson" (`f80488c9…`): `total_spent` restaurado para 0; `last_purchase_date`/`updated_at` ficaram com 19/11/2026.
**Não alterado:** VD-2092 e o aparelho `355535116747029`.
