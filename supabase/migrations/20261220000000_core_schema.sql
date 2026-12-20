-- Core schema for Quidd.
--
-- Given: the app reads and writes profiles, expenses and budgets through the
-- public anon key, and the spendable engine needs income, savings and bills.
-- Approach: every table carries the owner's id and has row-level security on,
-- so a signed-in user can only ever touch their own rows. Profiles are created
-- by a trigger on sign-up instead of by the app, because right after sign-up
-- (before email confirmation) the app has no session to insert with.

-- ─── Shared checks ────────────────────────────────────────────────────────────

create domain public.category as text
  check (value in ('food', 'travel', 'shopping', 'health',
                   'entertainment', 'bills', 'savings', 'other'));

create domain public.year_month as text
  check (value ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');

-- ─── Profiles ─────────────────────────────────────────────────────────────────

create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  name           text,
  avatar_url     text,
  currency       text not null default 'INR' check (char_length(currency) = 3),
  monthly_income numeric(12, 2) not null default 0 check (monthly_income >= 0),
  savings_goal   numeric(12, 2) not null default 0 check (savings_goal >= 0),
  created_at     timestamptz not null default now()
);

-- Given: a new row in auth.users. Approach: copy the name the app passed as
-- sign-up metadata. security definer lets it write despite RLS.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name)
  values (new.id, nullif(trim(new.raw_user_meta_data ->> 'name'), ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─── Expenses ─────────────────────────────────────────────────────────────────

create table public.expenses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount      numeric(12, 2) not null check (amount > 0),
  category    public.category not null,
  description text not null default '' check (char_length(description) <= 200),
  note        text check (char_length(note) <= 1000),
  date        date not null default current_date,
  mood        text check (mood in ('necessary', 'impulse', 'regret', 'happy')),
  recurring   boolean not null default false,
  created_at  timestamptz not null default now()
);

create index expenses_user_date_idx on public.expenses (user_id, date desc);

-- ─── Budgets ──────────────────────────────────────────────────────────────────

create table public.budgets (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category   public.category not null,
  month      public.year_month not null,
  amount     numeric(12, 2) not null check (amount >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, category, month)
);

-- ─── Bills (recurring, for the spendable engine) ──────────────────────────────

create table public.bills (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name            text not null check (char_length(name) between 1 and 80),
  amount          numeric(12, 2) not null check (amount > 0),
  due_day         smallint not null check (due_day between 1 and 31),
  -- The month this bill was last paid; paid this month when it equals the current month.
  last_paid_month public.year_month,
  active          boolean not null default true,
  created_at      timestamptz not null default now()
);

create index bills_user_idx on public.bills (user_id);

-- ─── Row-level security ───────────────────────────────────────────────────────
-- (select auth.uid()) is evaluated once per query instead of once per row.

alter table public.profiles enable row level security;
alter table public.expenses enable row level security;
alter table public.budgets  enable row level security;
alter table public.bills    enable row level security;

create policy "own profile: read"   on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "own profile: update" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "own expenses" on public.expenses for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "own budgets" on public.budgets for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "own bills" on public.bills for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
