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

-- Hız sınırı kayıtları. IP adresleri açık saklanmaz: gizli bir tuzla özetlenir ve 1 gün sonra silinir.
create table if not exists public.jenerik_secrets (
  id   int primary key default 1 check (id = 1),
  salt text not null
);
insert into public.jenerik_secrets (salt)
values (encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex'))
on conflict (id) do nothing;

create table if not exists public.rate_events (
  kind      text not null,
  key_hash  text not null,
  at        timestamptz not null default now()
);
create index if not exists rate_events_lookup_idx on public.rate_events (kind, key_hash, at);
create index if not exists rate_events_at_idx on public.rate_events (at);

-- Tablolara doğrudan erişim kapalı: herkes yalnızca aşağıdaki fonksiyonları çağırabilir.
alter table public.players         enable row level security;
alter table public.scores          enable row level security;
alter table public.jenerik_secrets enable row level security;
alter table public.rate_events     enable row level security;
revoke all on public.players, public.scores, public.jenerik_secrets, public.rate_events from public;
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on public.players, public.scores, public.jenerik_secrets, public.rate_events from %I', r);
    end if;
  end loop;
end $$;

-- İsteği yapanın IP adresi (Supabase bunu istek başlıklarında iletir). Bulunamazsa null.
create or replace function public.jenerik_client_ip()
returns text
language plpgsql
stable
as $$
declare
  h json;
  v text;
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    return null;
  end;
  if h is null then
    return null;
  end if;
  v := coalesce(h->>'cf-connecting-ip', nullif(split_part(coalesce(h->>'x-forwarded-for', ''), ',', 1), ''), h->>'x-real-ip');
  return nullif(btrim(v), '');
end;
$$;

-- Bir işlemi sayar; pencere içinde sınır aşıldıysa 'rate_limited' hatası verir.
create or replace function public.jenerik_rate_check(p_kind text, p_key text, p_max int, p_window interval)
returns void
language plpgsql
as $$
declare
  v_hash  text;
  v_count int;
begin
  if p_key is null then
    return;
  end if;
  select encode(sha256(convert_to(s.salt || ':' || p_key, 'UTF8')), 'hex') into v_hash
  from public.jenerik_secrets s where s.id = 1;

  delete from public.rate_events where at < now() - interval '1 day';

  select count(*) into v_count
  from public.rate_events
  where kind = p_kind and key_hash = v_hash and at > now() - p_window;

  if v_count >= p_max then
    raise exception 'rate_limited';
  end if;
  insert into public.rate_events (kind, key_hash) values (p_kind, v_hash);
end;
$$;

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

  -- Sahte hesap yağdırmaya karşı: IP başına saatte 5, toplamda saatte 300 yeni isim.
  perform jenerik_rate_check('register_ip', jenerik_client_ip(), 5, interval '1 hour');
  perform jenerik_rate_check('register_all', 'all', 300, interval '1 hour');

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
  -- Kod tahminine karşı: IP başına 10 dakikada 10 deneme.
  -- Hatalı kodda hata fırlatmak yerine sonuç döneriz; böylece başarısız denemeler de sayılır.
  perform jenerik_rate_check('login_ip', jenerik_client_ip(), 10, interval '10 minutes');

  select name into v_name from players where token_hash = jenerik_hash(p_code);
  if v_name is null then
    return json_build_object('error', 'invalid_code');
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
  v_scores json;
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

  -- Bölüm bölüm puanlar: başka cihazdan kodla girildiğinde "oynandı" bilgisi de gelsin.
  select coalesce(json_agg(json_build_object(
           'episode', episode_id, 'score', score, 'correct', correct, 'total', total
         ) order by episode_id), '[]'::json)
    into v_scores
  from scores where player_id = v_id;

  return json_build_object('name', v_name, 'total', v_total, 'episodes', v_eps, 'rank', v_rank, 'scores', v_scores);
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

  -- Puan spam'ine karşı: oyuncu başına 10 dakikada 30 gönderim.
  perform jenerik_rate_check('submit_player', v_id::text, 30, interval '10 minutes');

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
revoke execute on function public.jenerik_client_ip()       from public;
revoke execute on function public.jenerik_rate_check(text, text, int, interval) from public;
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke execute on function public.jenerik_client_ip() from %I', r);
      execute format('revoke execute on function public.jenerik_rate_check(text, text, int, interval) from %I', r);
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
