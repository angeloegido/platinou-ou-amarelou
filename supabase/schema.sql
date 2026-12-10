-- Platinou ou Amarelou? — banco do ranking (Supabase, plano grátis)
-- Cole no SQL Editor do seu projeto Supabase e clique em "Run".

create table if not exists players (
  code text not null,
  id text not null,               -- id do aparelho
  name text not null check (char_length(name) <= 30),
  avatar text,                    -- miniatura jpeg em base64 (~10 KB)
  status text not null default 'pending' check (status in ('pending','platinou','amarelou')),
  color text,
  brow text,
  courage int not null default 0,
  updated_at timestamptz default now(),
  primary key (code, id)
);

create table if not exists votes (
  code text not null,
  player_id text not null,
  voter text not null,
  created_at timestamptz default now(),
  primary key (code, player_id, voter),
  check (player_id <> voter)      -- não vale votar em si mesmo
);

create table if not exists shares (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  name text,
  color text,
  frames jsonb not null,
  created_at timestamptz default now()
);

create or replace view players_ranking as
  select p.*, coalesce(v.n, 0)::int as votes
  from players p
  left join (select code, player_id, count(*) n from votes group by code, player_id) v
    on v.code = p.code and v.player_id = p.id;

-- Brincadeira de família: acesso anônimo liberado (quem tem o link e o código participa).
alter table players enable row level security;
alter table votes enable row level security;
alter table shares enable row level security;
create policy "ler players" on players for select using (true);
create policy "gravar players" on players for insert with check (true);
create policy "atualizar players" on players for update using (true);
create policy "ler votos" on votes for select using (true);
create policy "votar" on votes for insert with check (true);
create policy "ler shares" on shares for select using (true);
create policy "criar shares" on shares for insert with check (true);

-- tempo real para o ranking
alter publication supabase_realtime add table players;
alter publication supabase_realtime add table votes;

-- limpeza opcional: links do 360° com mais de 30 dias
-- delete from shares where created_at < now() - interval '30 days';
