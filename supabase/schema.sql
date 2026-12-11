-- =====================================================================
-- Jenerik: oyuncular, skorlar ve liderlik tablosu
-- Supabase > SQL Editor'e bu dosyanın tamamını yapıştırıp "Run" deyin.
-- Tekrar çalıştırmak güvenlidir (mevcut veriyi silmez).
-- =====================================================================

-- İsim anahtarı: büyük/küçük harf ve Türkçe karakter farkını yok sayar.
-- "Gökhan", "gokhan" ve "GÖKHAN" aynı isim sayılır.
create or replace function public.jenerik_name_key(p_name text)
returns text
language sql
immutable
as $$
  select lower(translate(p_name, 'İIıÇçĞğÖöŞşÜü', 'iiiccggoossuu'));
$$;

-- Küfür / argo filtresi. Kandırma yollarını da yakalar:
-- büyük/küçük harf ve Türkçe karakter (SİKTİR), rakam (s1kt1r), araya işaret (s.i.k), harf uzatma (yarrrak).
-- "roots": ismin İÇİNDE geçmesi yeter. "words": yalnızca tek başına kelime olarak yasak
-- (kısa kelimeler; böylece "Işık", "Gotham", "Nazik", "Hitchcock" gibi masum isimler geçer).
create or replace function public.jenerik_name_is_bad(p_name text)
returns boolean
language plpgsql
immutable
as $$
declare
  roots text[] := array[
    'sikis', 'siktir', 'sikerim', 'sikeyim', 'sikiyim', 'sikik', 'sikici', 'sikmek', 'sikko',
    'orospu', 'orosbu', 'oruspu', 'orspu', 'pezevenk', 'yarrak', 'yarak', 'yarra',
    'amcik', 'amcuk', 'amina', 'aminak', 'kahpe', 'kaltak', 'kancik', 'gavat', 'yavsak', 'godos',
    'tasak', 'tassak', 'gotveren', 'gotlek', 'surtuk', 'ibne', 'pickurusu', 'anasini', 'bacini',
    'fuck', 'bitch', 'pussy', 'whore', 'faggot', 'nigger', 'nigga', 'asshole', 'dildo', 'porn',
    'hitler', 'bullshit'
  ];
  words text[] := array[
    'sik', 'sikim', 'sike', 'got', 'amk', 'amq', 'aq', 'mk', 'oc', 'pic', 'pust', 'pezo',
    'am', 'anan', 'anani', 'anana', 'yarram',
    'dick', 'cock', 'ass', 'sex', 'fag', 'nazi', 'kkk', 'cum', 'tit', 'tits', 'shit', 'cunt',
    'penis', 'rape', 'slut'
  ];
  v_key text;
  v_raw text;
  v_col text;
  w     text;
begin
  v_key := translate(public.jenerik_name_key(p_name), '013457@$!', 'oieastasi');
  v_raw := regexp_replace(v_key, '[^a-z]', '', 'g');          -- işaretler ve boşluklar atılır
  v_col := regexp_replace(v_raw, '(.)\1+', '\1', 'g');         -- tekrarlanan harfler teke iner

  if exists (select 1 from unnest(roots) r where strpos(v_raw, r) > 0 or strpos(v_col, r) > 0) then
    return true;
  end if;
  if v_raw = any(words) or v_col = any(words) then
    return true;
  end if;
  foreach w in array regexp_split_to_array(v_key, '[^a-z]+') loop
    if w <> '' and (w = any(words) or regexp_replace(w, '(.)\1+', '\1', 'g') = any(words)) then
      return true;
    end if;
  end loop;
  return false;
end;
$$;

create table if not exists public.players (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 3 and 20),
  token_hash  text not null unique,
  created_at  timestamptz not null default now()
);
create unique index if not exists players_name_key_idx on public.players (public.jenerik_name_key(name));

create table if not exists public.scores (
  player_id   uuid not null references public.players(id) on delete cascade,
  episode_id  text not null check (episode_id ~ '^[0-9]{3}$'),
  score       int  not null check (score >= 0),
  correct     int  not null check (correct >= 0),
  total       int  not null check (total between 1 and 40),
  updated_at  timestamptz not null default now(),
  primary key (player_id, episode_id)
);

-- Tablolara doğrudan erişim kapalı: herkes yalnızca aşağıdaki fonksiyonları çağırabilir.
alter table public.players enable row level security;
alter table public.scores  enable row level security;
revoke all on public.players, public.scores from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on public.players, public.scores from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on public.players, public.scores from authenticated';
  end if;
end $$;

create or replace function public.jenerik_hash(p_code text)
returns text
language sql
immutable
as $$
  select encode(sha256(convert_to(upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Fa-f]', '', 'g')), 'UTF8')), 'hex');
$$;

-- ---------------------------------------------------------------------
-- İsim al: benzersizse oyuncuyu oluşturur, kurtarma kodunu BİR KEZ döner.
-- ---------------------------------------------------------------------
create or replace function public.register_player(p_name text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_code text;
  v_id   uuid;
begin
  v_name := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  if char_length(v_name) < 3 or char_length(v_name) > 20 then
    raise exception 'name_length';
  end if;
  if v_name !~ '^[A-Za-z0-9ÇĞİÖŞÜçğıöşü_. -]+$' then
    raise exception 'name_chars';
  end if;
  if jenerik_name_is_bad(v_name) then
    raise exception 'name_bad';
  end if;

  -- 16 haneli kurtarma kodu (iki rastgele UUID'den)
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)
               || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  begin
    insert into players (name, token_hash)
    values (v_name, jenerik_hash(v_code))
    returning id into v_id;
  exception when unique_violation then
    raise exception 'name_taken';
  end;

  return json_build_object('name', v_name, 'code', v_code);
end;
$$;

-- ---------------------------------------------------------------------
-- Kurtarma koduyla giriş (başka cihaz / tarayıcı).
-- ---------------------------------------------------------------------
create or replace function public.login_player(p_code text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  select name into v_name from players where token_hash = jenerik_hash(p_code);
  if v_name is null then
    raise exception 'invalid_code';
  end if;
  return json_build_object('name', v_name);
end;
$$;

-- ---------------------------------------------------------------------
-- Oyuncunun genel özeti: toplam puan ve sıra.
-- ---------------------------------------------------------------------
create or replace function public.player_summary(p_code text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id     uuid;
  v_name   text;
  v_total  bigint;
  v_eps    int;
  v_rank   bigint;
begin
  select id, name into v_id, v_name from players where token_hash = jenerik_hash(p_code);
  if v_id is null then
    raise exception 'invalid_code';
  end if;

  select coalesce(sum(score), 0), count(*) into v_total, v_eps from scores where player_id = v_id;

  if v_eps = 0 then
    v_rank := null;
  else
    select count(*) + 1 into v_rank
    from (select player_id, sum(score) as t from scores group by player_id) x
    where x.t > v_total;
  end if;

  return json_build_object('name', v_name, 'total', v_total, 'episodes', v_eps, 'rank', v_rank);
end;
$$;

-- ---------------------------------------------------------------------
-- Puan gönder: her bölümün EN İYİ puanı saklanır.
-- ---------------------------------------------------------------------
create or replace function public.submit_score(p_code text, p_episode text, p_score int, p_correct int, p_total int)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id       uuid;
  v_previous int;
begin
  select id into v_id from players where token_hash = jenerik_hash(p_code);
  if v_id is null then
    raise exception 'invalid_code';
  end if;

  -- Akla yatkın değerler: her doğru 100 puan, süre bonusu en fazla 600.
  if p_episode !~ '^[0-9]{3}$'
     or p_total < 1 or p_total > 40
     or p_correct < 0 or p_correct > p_total
     or p_score < p_correct * 100 or p_score > p_correct * 100 + 600 then
    raise exception 'invalid_score';
  end if;

  select score into v_previous from scores where player_id = v_id and episode_id = p_episode;

  insert into scores (player_id, episode_id, score, correct, total)
  values (v_id, p_episode, p_score, p_correct, p_total)
  on conflict (player_id, episode_id) do update
    set score = excluded.score, correct = excluded.correct, total = excluded.total, updated_at = now()
    where excluded.score > scores.score;

  return json_build_object(
    'improved', v_previous is null or p_score > v_previous,
    'previous', v_previous,
    'summary', player_summary(p_code)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Liderlik tablosu: bölümlerdeki en iyi puanların toplamı.
-- ---------------------------------------------------------------------
create or replace function public.get_leaderboard(p_limit int default 50)
returns table (rank bigint, name text, total bigint, episodes bigint, correct bigint)
language sql
stable
security definer
set search_path = public
as $$
  select rank() over (order by sum(s.score) desc) as rank,
         p.name,
         sum(s.score)   as total,
         count(*)       as episodes,
         sum(s.correct) as correct
  from scores s
  join players p on p.id = s.player_id
  group by p.id, p.name
  order by total desc, p.name
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;

-- Yardımcı fonksiyonlar dışarıdan çağrılamaz (yalnızca yukarıdaki fonksiyonların içinde kullanılır).
revoke execute on function public.jenerik_name_is_bad(text) from public;
revoke execute on function public.jenerik_name_key(text)    from public;
revoke execute on function public.jenerik_hash(text)        from public;
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke execute on function public.jenerik_name_is_bad(text) from %I', r);
      execute format('revoke execute on function public.jenerik_name_key(text) from %I', r);
      execute format('revoke execute on function public.jenerik_hash(text) from %I', r);
    end if;
  end loop;
end $$;

-- Yalnızca bu fonksiyonlar dışarıya açık.
revoke execute on function public.register_player(text)                    from public;
revoke execute on function public.login_player(text)                       from public;
revoke execute on function public.player_summary(text)                     from public;
revoke execute on function public.submit_score(text, text, int, int, int)  from public;
revoke execute on function public.get_leaderboard(int)                     from public;
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('grant execute on function public.register_player(text) to %I', r);
      execute format('grant execute on function public.login_player(text) to %I', r);
      execute format('grant execute on function public.player_summary(text) to %I', r);
      execute format('grant execute on function public.submit_score(text, text, int, int, int) to %I', r);
      execute format('grant execute on function public.get_leaderboard(int) to %I', r);
    end if;
  end loop;
end $$;
