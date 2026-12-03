-- Nexus Jur — estrutura inicial do banco (PostgreSQL 15+ / Supabase)
create extension if not exists pgcrypto;
create extension if not exists citext;

-- Planos comerciais
create table plans (
  code          text primary key check (code in ('office','business','enterprise')),
  name          text not null,
  price_cents   integer,                -- null = sob consulta
  max_users     integer,                -- null = personalizado
  features      text[] not null,        -- módulos liberados pelo plano
  stripe_price_id text,                 -- configurado por variável de ambiente no bootstrap
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

-- Escritórios (clientes da plataforma)
create table organizations (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(name) between 2 and 160),
  is_test     boolean not null default false,  -- conta de teste interna: fora das métricas comerciais
  created_at  timestamptz not null default now()
);

-- Usuários. role: client (usuário de um escritório) ou admin (equipe Nexus, sem escritório)
create table users (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid references organizations(id) on delete cascade,
  email          citext not null unique,
  name           text not null check (length(name) between 2 and 120),
  password_hash  text not null,
  role           text not null check (role in ('client','admin')),
  org_role       text check (org_role in ('owner','member')),
  title          text,                   -- função no escritório (advogado, estagiário, RH...)
  is_test        boolean not null default false,
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  last_login_at  timestamptz,
  constraint client_has_org check ((role = 'client' and org_id is not null and org_role is not null) or (role = 'admin' and org_id is null))
);
create index users_org_idx on users(org_id);

-- Sessões (o navegador guarda só um token aleatório; aqui fica o hash)
create table sessions (
  id          uuid primary key default gen_random_uuid(),
  token_hash  text not null unique,
  user_id     uuid not null references users(id) on delete cascade,
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  ip          text,
  user_agent  text
);
create index sessions_user_idx on sessions(user_id);
create index sessions_exp_idx on sessions(expires_at);

-- Tentativas de login (proteção contra força bruta)
create table login_attempts (
  id          bigserial primary key,
  email       citext,
  ip          text,
  success     boolean not null,
  created_at  timestamptz not null default now()
);
create index login_attempts_email_idx on login_attempts(email, created_at desc);
create index login_attempts_ip_idx on login_attempts(ip, created_at desc);

-- Redefinição de senha (token de uso único, guardado como hash)
create table password_resets (
  token_hash  text primary key,
  user_id     uuid not null references users(id) on delete cascade,
  expires_at  timestamptz not null,
  used_at     timestamptz,
  created_at  timestamptz not null default now()
);

-- Assinaturas: o plano só fica ativo com confirmação do provedor de pagamento
create table subscriptions (
  id                        uuid primary key default gen_random_uuid(),
  org_id                    uuid not null references organizations(id) on delete cascade,
  plan_code                 text not null references plans(code),
  status                    text not null check (status in ('pending','active','past_due','canceled','refunded')),
  provider                  text not null check (provider in ('stripe','internal')),
  provider_customer_id      text,
  provider_subscription_id  text unique,
  current_period_end        timestamptz,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);
create index subscriptions_org_idx on subscriptions(org_id, status);

-- Pedidos (uma tentativa de compra)
create table orders (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references organizations(id) on delete cascade,
  user_id               uuid references users(id) on delete set null,
  plan_code             text not null references plans(code),
  amount_cents          integer not null check (amount_cents >= 0),
  status                text not null check (status in ('pending','approved','canceled','refunded','failed')),
  provider              text not null default 'stripe',
  provider_checkout_id  text unique,
  idempotency_key       text not null unique,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index orders_org_idx on orders(org_id, created_at desc);
create index orders_status_idx on orders(status, created_at desc);

-- Pagamentos confirmados/alterados pelo provedor
create table payments (
  id                   uuid primary key default gen_random_uuid(),
  order_id             uuid references orders(id) on delete set null,
  org_id               uuid references organizations(id) on delete set null,
  provider_payment_id  text not null unique,
  amount_cents         integer not null,
  status               text not null check (status in ('approved','pending','failed','refunded','canceled')),
  method               text,
  raw                  jsonb,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index payments_created_idx on payments(created_at desc);

-- Notificações recebidas do provedor (evita processar o mesmo evento duas vezes)
create table webhook_events (
  provider_event_id  text primary key,
  provider           text not null,
  type               text not null,
  received_at        timestamptz not null default now(),
  processed_at       timestamptz,
  error              text
);

-- ===== Módulos da plataforma =====
create table tasks (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references organizations(id) on delete cascade,
  title           text not null check (length(title) between 2 and 200),
  description     text check (length(description) <= 5000),
  status          text not null default 'todo' check (status in ('todo','doing','review','done')),
  priority        text not null default 'normal' check (priority in ('baixa','normal','alta')),
  due_date        date,
  process_number  text check (process_number ~ '^[0-9.\-/]{1,30}$'),
  assignee_id     uuid references users(id) on delete set null,
  created_by      uuid references users(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index tasks_org_idx on tasks(org_id, status);
create index tasks_assignee_idx on tasks(assignee_id);

create table task_comments (
  id          uuid primary key default gen_random_uuid(),
  task_id     uuid not null references tasks(id) on delete cascade,
  org_id      uuid not null references organizations(id) on delete cascade,
  user_id     uuid references users(id) on delete set null,
  body        text not null check (length(body) between 1 and 4000),
  created_at  timestamptz not null default now()
);
create index task_comments_task_idx on task_comments(task_id, created_at);

create table task_history (
  id          bigserial primary key,
  task_id     uuid not null references tasks(id) on delete cascade,
  org_id      uuid not null references organizations(id) on delete cascade,
  user_id     uuid references users(id) on delete set null,
  action      text not null,
  created_at  timestamptz not null default now()
);
create index task_history_task_idx on task_history(task_id, created_at);

create table events (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references organizations(id) on delete cascade,
  title         text not null check (length(title) between 2 and 200),
  type          text not null check (type in ('audiencia','prazo','reuniao','outro')),
  starts_at     timestamptz not null,
  location      text check (length(location) <= 200),
  notes         text check (length(notes) <= 2000),
  validated_by  uuid references users(id) on delete set null,  -- prazos: validação por advogado
  validated_at  timestamptz,
  created_by    uuid references users(id) on delete set null,
  created_at    timestamptz not null default now()
);
create index events_org_idx on events(org_id, starts_at);

create table conversations (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references organizations(id) on delete cascade,
  name        text check (length(name) <= 80),
  is_group    boolean not null default false,
  created_by  uuid references users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create table conversation_members (
  conversation_id  uuid not null references conversations(id) on delete cascade,
  user_id          uuid not null references users(id) on delete cascade,
  last_read_at     timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index conversation_members_user_idx on conversation_members(user_id);
create table messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references conversations(id) on delete cascade,
  org_id           uuid not null references organizations(id) on delete cascade,
  user_id          uuid references users(id) on delete set null,
  body             text not null check (length(body) between 1 and 4000),
  created_at       timestamptz not null default now()
);
create index messages_conv_idx on messages(conversation_id, created_at);

-- Satisfação
create table feedback (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid references organizations(id) on delete set null,
  user_id     uuid references users(id) on delete set null,
  rating      integer not null check (rating between 1 and 5),
  comment     text check (length(comment) <= 2000),
  created_at  timestamptz not null default now()
);
create index feedback_created_idx on feedback(created_at desc);

-- Auditoria e logs técnicos
create table activity_logs (
  id          bigserial primary key,
  org_id      uuid references organizations(id) on delete set null,
  user_id     uuid references users(id) on delete set null,
  scope       text not null default 'app' check (scope in ('app','admin','auth','billing','system')),
  action      text not null,
  details     jsonb,
  ip          text,
  created_at  timestamptz not null default now()
);
create index activity_logs_created_idx on activity_logs(created_at desc);
create index activity_logs_org_idx on activity_logs(org_id, created_at desc);
create index activity_logs_scope_idx on activity_logs(scope, created_at desc);

create table error_logs (
  id          bigserial primary key,
  source      text not null,
  message     text not null,
  details     jsonb,
  created_at  timestamptz not null default now()
);
create index error_logs_created_idx on error_logs(created_at desc);

create table schema_migrations (version text primary key, applied_at timestamptz not null default now());
