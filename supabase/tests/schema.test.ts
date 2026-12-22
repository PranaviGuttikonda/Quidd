import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';

/**
 * Given: the SQL migrations in supabase/migrations.
 * Approach: run them on an in-process Postgres (PGlite) with a small stand-in for
 * Supabase's auth schema, then act as different users through the same
 * `authenticated` role and JWT claim Supabase uses, and check what each can see.
 */

const MIGRATIONS = join(__dirname, '..', 'migrations');

// Minimal copy of what Supabase provides: the roles, auth.users and auth.uid().
const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (
    id uuid primary key,
    email text,
    raw_user_meta_data jsonb not null default '{}'
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`;

// Supabase grants table access to these roles by default; RLS then filters rows.
const SUPABASE_GRANTS = `
  grant usage on schema public to anon, authenticated;
  grant all on all tables in schema public to anon, authenticated;
`;

const ALICE = '00000000-0000-4000-8000-00000000000a';
const BOB = '00000000-0000-4000-8000-00000000000b';

let db: PGlite;

async function signUp(id: string, name?: string) {
  await db.query('insert into auth.users (id, raw_user_meta_data) values ($1, $2)', [
    id,
    JSON.stringify(name === undefined ? {} : { name }),
  ]);
}

/** Runs fn as a signed-in user (or anon when id is null), then switches back. */
async function as<T>(id: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role ${id ? 'authenticated' : 'anon'}`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [id ?? '']);
  try {
    return await fn();
  } finally {
    await db.exec('reset role');
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
  }
}

const rows = async (sql: string, params: unknown[] = []) => (await db.query<any>(sql, params)).rows;

async function addExpense(amount = 250, date = '2026-12-20') {
  return rows(
    `insert into public.expenses (amount, category, description, date)
     values ($1, 'food', 'swiggy', $2) returning *`,
    [amount, date],
  );
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_STUB);
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(join(MIGRATIONS, file), 'utf8'));
  }
  await db.exec(SUPABASE_GRANTS);
  await signUp(ALICE, 'Alice');
  await signUp(BOB, '  ');
});

describe('sign-up trigger', () => {
  it('creates a profile with the sign-up name and INR default', async () => {
    const [p] = await rows('select * from public.profiles where id = $1', [ALICE]);
    expect(p).toMatchObject({ name: 'Alice', currency: 'INR' });
  });

  it('stores a blank name as null', async () => {
    const [p] = await rows('select name from public.profiles where id = $1', [BOB]);
    expect(p.name).toBeNull();
  });
});

describe('row-level security', () => {
  it('fills user_id from the session and returns the row to its owner', async () => {
    const [e] = await as(ALICE, () => addExpense());
    expect(e.user_id).toBe(ALICE);
    expect(await as(ALICE, () => rows('select id from public.expenses'))).toHaveLength(1);
  });

  it("hides other users' expenses, budgets, bills and profiles", async () => {
    await as(ALICE, async () => {
      await rows(`insert into public.budgets (category, month, amount) values ('food', '2026-12', 5000)`);
      await rows(`insert into public.bills (name, amount, due_day) values ('rent', 15000, 1)`);
    });
    await as(BOB, async () => {
      for (const t of ['expenses', 'budgets', 'bills']) {
        expect(await rows(`select * from public.${t}`)).toHaveLength(0);
      }
      expect(await rows('select * from public.profiles where id = $1', [ALICE])).toHaveLength(0);
    });
  });

  it("cannot update or delete another user's expense", async () => {
    await as(BOB, async () => {
      expect((await db.query('update public.expenses set amount = 1')).affectedRows).toBe(0);
      expect((await db.query('delete from public.expenses')).affectedRows).toBe(0);
    });
    const [e] = await rows('select amount from public.expenses where user_id = $1', [ALICE]);
    expect(Number(e.amount)).toBe(250);
  });

  it('cannot insert a row on behalf of someone else', async () => {
    await expect(
      as(BOB, () =>
        rows(`insert into public.expenses (user_id, amount, category) values ($1, 10, 'food')`, [ALICE]),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("cannot move their own row to another user's account", async () => {
    await expect(
      as(ALICE, () => rows('update public.expenses set user_id = $1', [BOB])),
    ).rejects.toThrow(/row-level security/);
  });

  it('gives a signed-out client nothing', async () => {
    await as(null, async () => {
      expect(await rows('select * from public.expenses')).toHaveLength(0);
      expect(await rows('select * from public.profiles')).toHaveLength(0);
      await expect(addExpense()).rejects.toThrow();
    });
  });
});

describe('constraints', () => {
  const rejects = (sql: string) => expect(as(ALICE, () => rows(sql))).rejects.toThrow();

  it('rejects zero or negative amounts', async () => {
    await rejects(`insert into public.expenses (amount, category) values (0, 'food')`);
    await rejects(`insert into public.expenses (amount, category) values (-5, 'food')`);
  });

  it('rejects unknown categories', async () => {
    await rejects(`insert into public.expenses (amount, category) values (10, 'crypto')`);
  });

  it('rejects malformed budget months', async () => {
    await rejects(`insert into public.budgets (category, month, amount) values ('food', '2026-13', 1)`);
    await rejects(`insert into public.budgets (category, month, amount) values ('food', '2026-1', 1)`);
  });

  it('keeps one budget per user, category and month, but allows the same for another user', async () => {
    await rejects(`insert into public.budgets (category, month, amount) values ('food', '2026-12', 1)`);
    await as(BOB, () =>
      rows(`insert into public.budgets (category, month, amount) values ('food', '2026-12', 1)`),
    );
  });

  it('rejects bill due days outside 1-31', async () => {
    await rejects(`insert into public.bills (name, amount, due_day) values ('x', 1, 0)`);
    await rejects(`insert into public.bills (name, amount, due_day) values ('x', 1, 32)`);
  });
});

describe('month queries', () => {
  it("fails for '-31' in a short month, which is why the app queries < next month", async () => {
    await expect(
      rows(`select * from public.expenses where date <= '2026-02-31'`),
    ).rejects.toThrow(/out of range/);
  });

  it('half-open range [first of month, first of next month) finds February expenses', async () => {
    await as(ALICE, () => addExpense(99, '2026-02-28'));
    const feb = await as(ALICE, () =>
      rows(`select * from public.expenses where date >= '2026-02-01' and date < '2026-03-01'`),
    );
    expect(feb.map((e) => Number(e.amount))).toEqual([99]);
  });
});

describe('account deletion', () => {
  it("removes the user's profile and data", async () => {
    await rows('delete from auth.users where id = $1', [ALICE]);
    for (const t of ['expenses', 'budgets', 'bills']) {
      expect(await rows(`select * from public.${t} where user_id = $1`, [ALICE])).toHaveLength(0);
    }
    expect(await rows('select * from public.profiles where id = $1', [ALICE])).toHaveLength(0);
  });
});
