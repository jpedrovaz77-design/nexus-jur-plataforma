# Nexus Jur — plataforma

Site de vendas + plataforma real para escritórios de advocacia: login, cadastro, recuperação de senha,
módulos do cliente com banco de dados, painel administrativo com métricas reais e pagamentos pelo Stripe.

**Custo para colocar no ar: R$ 0** (Vercel Hobby + Supabase Free + Stripe em modo de teste + GitHub Actions).

## O que está pronto

| Área | Situação |
|---|---|
| Login, cadastro, sessão segura (cookie httpOnly, token com hash no banco), logout | ✅ |
| Recuperação e redefinição de senha (link de uso único, 1h) | ✅ (e-mail via Resend opcional; sem ele, o admin/responsável gera o link) |
| Bloqueio por tentativas erradas (5 por e-mail / 20 por IP em 15 min) | ✅ |
| Permissões por plano (Office / Business / Enterprise) e por papel (responsável / membro / admin) | ✅ |
| Isolamento entre escritórios (todas as consultas filtram pelo escritório da sessão) | ✅ testado |
| Tarefas (quadro, prazos, responsável, comentários, histórico) | ✅ |
| Calendário (audiências, prazos com validação por advogado, reuniões) | ✅ |
| Conversas internas (atualização a cada 4s) | ✅ |
| Histórico de atividades, equipe com convites e limite de usuários do plano | ✅ |
| Assinatura: checkout Stripe, portal de cobrança, pedidos | ✅ (precisa das chaves) |
| Webhook Stripe com assinatura verificada e idempotência | ✅ testado |
| Plano liberado **somente** pela confirmação do provedor (nunca pela página de retorno) | ✅ |
| Admin: clientes, receita, evolução mensal, planos, pedidos, transações, satisfação, uso, erros, auditoria, disponibilidade | ✅ |
| Processos, Biblioteca, Férias, Nexus IA, Ponto, Financeiro, Portal, Automações, Relatórios, Integrações | ⏳ **não desenvolvidos** — a tela informa isso claramente; nada é simulado |

## Colocar no ar (gratuito)

1. **Supabase** (supabase.com → New project). Em *Connect → Transaction pooler*, copie a URL (porta 6543) e troque `[YOUR-PASSWORD]` pela senha do banco.
2. **Vercel** (vercel.com → Add New → Project → importe este repositório do GitHub).
   Em *Environment Variables* cadastre as variáveis de `.env.example` (no mínimo `DATABASE_URL`, `APP_URL`, `SETUP_TOKEN`, `ADMIN_*`, `TEST_ENTERPRISE_*`). Clique em **Deploy**.
3. **Inicializar**: abra `https://SEU-SITE/setup`, informe o `SETUP_TOKEN`. Isso cria as tabelas, os planos, a conta administrativa e a conta de teste. Pode rodar de novo com segurança.
   Depois, se quiser, apague `SETUP_TOKEN` na Vercel para desativar a página.
4. **Stripe (modo de teste)** — dashboard.stripe.com:
   - *Product catalog* → crie "Nexus Office" (R$ 200,00/mês, recorrente) e "Nexus Business" (R$ 369,90/mês). Copie os IDs `price_...` para `STRIPE_PRICE_OFFICE` e `STRIPE_PRICE_BUSINESS`.
   - *Developers → API keys* → `STRIPE_SECRET_KEY` (sk_test_...).
   - *Developers → Webhooks* → endpoint `https://SEU-SITE/api/stripe/webhook` com os eventos:
     `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`,
     `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`, `charge.refunded`. Copie o *Signing secret* para `STRIPE_WEBHOOK_SECRET`.
   - *Settings → Billing → Customer portal* → salve as configurações (habilita "Gerenciar pagamento / cancelar").
   - Rode o `/setup` de novo para gravar os preços. Teste com o cartão `4242 4242 4242 4242`.
5. **Backups**: no GitHub, *Settings → Secrets → Actions* → crie `DATABASE_URL`. O workflow `backup-banco` gera um dump diário guardado por 30 dias (aba *Actions*).
6. **Monitoramento**: cadastre `https://SEU-SITE/api/health` no UptimeRobot (grátis) para receber alerta se cair. Erros ficam em *Admin → Logs*.

## Desenvolvimento local

```bash
npm install
cp .env.example .env.local   # preencha DATABASE_URL e as contas
npm run bootstrap            # migrações + planos + contas
npm run dev
npm test                     # testes de webhook e ponta a ponta (servidor rodando)
```

## Segurança

- Nenhuma credencial no código: tudo por variável de ambiente; senhas com bcrypt (custo 12).
- `/admin` é protegido por sessão + papel `admin` verificados no servidor em cada página e ação (sem isso: 404).
- A conta de teste Enterprise é `client` (não admin) e fica fora das métricas comerciais (`is_test`).
- Ações sensíveis do admin e de pagamentos são registradas em `activity_logs`.
