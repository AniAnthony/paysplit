// All money is stored as whole kobo (integers). Never floats.
export const schema = `
create table if not exists users (
  id text primary key, email text unique not null, name text not null, password_hash text not null,
  payday int not null default 25 check (payday between 1 and 28),
  kyc_status text not null default 'unverified', kyc_last4 text,
  account_number text unique, bank_name text, customer_ref text,
  failed_logins int not null default 0, locked_until timestamptz,
  created_at timestamptz not null default now());
create table if not exists sessions (
  token_hash text primary key, user_id text not null references users(id) on delete cascade,
  expires_at timestamptz not null);
create table if not exists wallets (
  id text primary key, user_id text not null references users(id), name text not null);
create table if not exists beneficiaries (
  id text primary key, user_id text not null references users(id), name text not null,
  bank_code text not null, account_number text not null, recipient_ref text,
  active boolean not null default true);
create table if not exists rules (
  id text primary key, user_id text not null references users(id),
  kind text not null check (kind in ('fixed','percent')),
  value bigint not null check (value > 0),
  wallet_id text references wallets(id), beneficiary_id text references beneficiaries(id),
  position serial, active boolean not null default true,
  check ((wallet_id is null) <> (beneficiary_id is null)));
create table if not exists payins (
  reference text primary key, user_id text not null references users(id),
  amount bigint not null check (amount > 0), created_at timestamptz not null default now());
create table if not exists split_runs (
  id text primary key, user_id text not null references users(id),
  run_key text not null, trigger text not null, base_amount bigint not null,
  created_at timestamptz not null default now(),
  unique (user_id, run_key));          -- a pay cycle can never run twice
create table if not exists transfers (
  id text primary key, run_id text not null references split_runs(id), user_id text not null references users(id),
  label text not null, amount bigint not null check (amount >= 0),
  wallet_id text references wallets(id), beneficiary_id text references beneficiaries(id),
  status text not null, reason text, attempt int not null default 1,
  updated_at timestamptz not null default now());
-- Double-entry ledger: every journal's entries sum to zero; rows are never edited.
create table if not exists journals (
  id text primary key, user_id text not null references users(id), ref text unique not null,
  memo text not null, created_at timestamptz not null default now());
create table if not exists entries (
  id serial primary key, journal_id text not null references journals(id),
  account text not null, amount bigint not null);
create index if not exists entries_account on entries(account);
create table if not exists notifications (
  id text primary key, user_id text not null references users(id), message text not null,
  read boolean not null default false, created_at timestamptz not null default now());
`;
export const authSchema = `
create table if not exists codes (
  token text primary key, purpose text not null, identifier text not null, name text,
  code_hash text not null, expires_at timestamptz not null, attempts int not null default 0,
  verified boolean not null default false, created_at timestamptz not null default now());
`;

// Safe to run repeatedly; upgrades databases created by earlier versions.
export const upgrades = `
alter table users add column if not exists phone text;
alter table users add column if not exists employer text;
alter table users add column if not exists salary_amount bigint;
alter table users add column if not exists email_alerts boolean not null default true;
alter table wallets add column if not exists category text not null default 'Savings';
alter table beneficiaries add column if not exists category text not null default 'Family Support';
alter table users add column if not exists country text;
alter table wallets add column if not exists target bigint;
alter table wallets add column if not exists color text not null default 'green';
alter table wallets add column if not exists created_at timestamptz not null default now();
alter table beneficiaries add column if not exists narration text;
alter table beneficiaries add column if not exists created_at timestamptz not null default now();
alter table rules add column if not exists name text;
alter table rules add column if not exists priority int not null default 5;
alter table rules add column if not exists paused boolean not null default false;
alter table rules add column if not exists created_at timestamptz not null default now();
`;
