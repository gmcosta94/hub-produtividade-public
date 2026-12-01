-- Blocos de tempo do dia, a coluna Em revisão e a prioridade das tarefas.
--
-- Blocos: cada dia tem os seus, com início, fim, nome e, se quiser, a tarefa
-- que o bloco vai atender. Guardam-se duas versões: a de agora (as linhas de
-- bloco) e a primeira, gravada quando a pessoa diz que o plano está pronto
-- (dia.plano_inicial). Mudar depois disso marca o dia como replanejado. O dia
-- pode começar pela semana base do ciclo (os blocos daquele dia da semana).
--
-- Em revisão: tarefa aberta, da semana, que saiu das mãos da pessoa (espera
-- retorno, aprovação, conferência). Não conta para o limite de Fazendo.
--
-- Prioridade: alta, média ou baixa, opcional. Só ordena e sinaliza.

-- ══ Tarefa: revisão e prioridade ══════════════════════════════════════════

alter table public.tarefa
  add column em_revisao  boolean not null default false,
  add column prioridade  text check (prioridade in ('alta', 'media', 'baixa'));

create or replace function public.arrumar_tarefa()
returns trigger
language plpgsql
as $$
declare
  v_max    int;
  v_no_dia int;
begin
  new.titulo := trim(new.titulo);
  if new.titulo = '' then
    raise exception 'A tarefa precisa de um título.';
  end if;

  -- O projeto dá a área e, se a tarefa não disser, o objetivo.
  if new.projeto_id is not null then
    select area_id, coalesce(new.objetivo_id, objetivo_id)
      into new.area_id, new.objetivo_id
      from public.projeto where id = new.projeto_id;
  elsif new.objetivo_id is not null then
    select area_id into new.area_id from public.objetivo where id = new.objetivo_id;
  end if;

  if new.estado = 'feita' then
    if tg_op = 'INSERT' or old.estado <> 'feita' then
      new.feita_em := now();
    end if;
  else
    new.feita_em := null;
  end if;

  -- O dia manda na semana: a tarefa do dia é da semana desse dia.
  if new.dia is not null then
    new.semana := public.inicio_da_semana(new.dia);
  end if;

  -- Tarefa com dia ou semana já foi decidida: sai da entrada.
  if (new.dia is not null or new.semana is not null) and new.estado = 'entrada' then
    new.estado := 'aberta';
  end if;

  -- Só tarefa aberta e com semana pode estar em andamento ou em revisão,
  -- e nunca nas duas ao mesmo tempo.
  if new.estado <> 'aberta' or new.semana is null then
    new.em_andamento := false;
    new.em_revisao := false;
  end if;
  if new.em_revisao then
    new.em_andamento := false;
  end if;

  -- Fazendo não tem trava: passar de fazendo_max é permitido, e o quadro
  -- avisa a sobrecarga. Em revisão não conta para esse limite.

  if new.dia is not null and new.estado = 'aberta'
     and (tg_op = 'INSERT' or old.dia is distinct from new.dia or old.estado <> 'aberta') then
    select valor::int into v_max from public.parametro where chave = 'espacos_extras_dia';
    select count(*) into v_no_dia
    from public.tarefa
    where dia = new.dia and estado in ('aberta', 'feita') and id is distinct from new.id;
    if v_max is not null and v_no_dia >= v_max then
      raise exception 'Este dia já tem % tarefas. Tire uma ou deixe esta para outro dia.', v_max;
    end if;
  end if;

  return new;
end;
$$;

-- As colunas novas entram no fim da view.
create or replace view public.v_tarefa
with (security_invoker = true) as
select
  t.id,
  t.titulo,
  t.detalhe,
  t.estado,
  t.area_id,
  a.nome as area,
  t.projeto_id,
  p.nome as projeto,
  case when t.estado = 'aberta' and t.dia < public.hoje() then null else t.dia end as dia,
  t.feita_em,
  t.criado_em,
  t.semana,
  t.objetivo_id,
  o.titulo as objetivo,
  t.em_andamento,
  p.cliente,
  t.em_revisao,
  t.prioridade
from public.tarefa t
left join public.area a on a.id = t.area_id
left join public.projeto p on p.id = t.projeto_id
left join public.objetivo o on o.id = t.objetivo_id;

revoke all on public.v_tarefa from anon;
grant select on public.v_tarefa to authenticated;

-- ══ Blocos do dia ═════════════════════════════════════════════════════════

alter table public.dia
  add column plano_em        timestamptz,   -- quando o plano foi dado como pronto
  add column plano_inicial   jsonb,         -- os blocos naquele momento
  add column replanejado_em  timestamptz;   -- a última mudança depois disso

create table public.bloco (
  id             bigint generated always as identity primary key,
  data           date not null,
  inicio         time not null,
  fim            time not null,
  titulo         text not null,
  tarefa_id      bigint references public.tarefa (id) on delete set null,
  area_id        bigint references public.area (id) on delete set null,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  constraint bloco_horario check (fim > inicio)
);

create index bloco_por_data on public.bloco (data, inicio);
create index bloco_por_tarefa on public.bloco (tarefa_id) where tarefa_id is not null;

select public.aplicar_acesso_padrao('public.bloco');

-- O nome sai da tarefa quando não é escrito; a área também.
create function public.arrumar_bloco()
returns trigger
language plpgsql
as $$
declare
  v_titulo text;
  v_area   bigint;
begin
  new.titulo := trim(coalesce(new.titulo, ''));
  if new.tarefa_id is not null then
    select titulo, area_id into v_titulo, v_area from public.tarefa where id = new.tarefa_id;
    if new.titulo = '' then
      new.titulo := v_titulo;
    end if;
    new.area_id := coalesce(v_area, new.area_id);
  end if;
  if new.titulo = '' then
    raise exception 'Dê um nome ao bloco ou escolha uma tarefa.';
  end if;
  if new.fim <= new.inicio then
    raise exception 'O bloco precisa terminar depois de começar.';
  end if;
  return new;
end;
$$;

create trigger arrumar_bloco
  before insert or update on public.bloco
  for each row execute function public.arrumar_bloco();

-- Mexer nos blocos depois do plano pronto marca o dia como replanejado.
create function public.marcar_replanejado()
returns trigger
language plpgsql
as $$
begin
  update public.dia
     set replanejado_em = now()
   where plano_em is not null
     and data in (
       select (case when tg_op = 'DELETE' then old.data else new.data end)
       union
       select (case when tg_op = 'UPDATE' then old.data end));
  return null;
end;
$$;

create trigger marcar_replanejado
  after insert or update or delete on public.bloco
  for each row execute function public.marcar_replanejado();

create view public.v_bloco
with (security_invoker = true) as
select
  b.id,
  b.data,
  b.inicio,
  b.fim,
  (extract(epoch from (b.fim - b.inicio)) / 60)::int as duracao_min,
  b.titulo,
  b.tarefa_id,
  t.titulo     as tarefa,
  t.estado     as tarefa_estado,
  t.prioridade as tarefa_prioridade,
  b.area_id,
  a.nome       as area
from public.bloco b
left join public.tarefa t on t.id = b.tarefa_id
left join public.area a on a.id = b.area_id;

revoke all on public.v_bloco from anon;
grant select on public.v_bloco to authenticated;

-- Plano pronto: grava a primeira versão do dia. Chamar de novo não muda nada.
create function public.fechar_plano_do_dia(p_data date)
returns void
language plpgsql
as $$
begin
  if not exists (select 1 from public.bloco where data = p_data) then
    raise exception 'Este dia ainda não tem blocos.';
  end if;
  insert into public.dia (data) values (p_data) on conflict (data) do nothing;
  update public.dia
     set plano_em = now(),
         replanejado_em = null,
         plano_inicial = (
           select jsonb_agg(jsonb_build_object(
                    'inicio', to_char(b.inicio, 'HH24:MI'),
                    'fim', to_char(b.fim, 'HH24:MI'),
                    'titulo', b.titulo,
                    'tarefa_id', b.tarefa_id)
                  order by b.inicio, b.id)
           from public.bloco b where b.data = p_data)
   where data = p_data and plano_em is null;
end;
$$;

-- Começar o dia pela semana base do ciclo: os blocos daquele dia da semana.
create function public.blocos_da_semana_base(p_data date)
returns int
language plpgsql
as $$
declare
  v_ciclo  bigint;
  v_linhas int;
begin
  if exists (select 1 from public.bloco where data = p_data) then
    raise exception 'Este dia já tem blocos.';
  end if;
  select id into v_ciclo
  from public.ciclo
  where encerrado_em is null and p_data between inicio and fim
  order by inicio desc
  limit 1;
  if v_ciclo is null then
    raise exception 'Não há ciclo neste dia, então não há semana base.';
  end if;
  insert into public.bloco (data, inicio, fim, titulo, area_id)
  select p_data, inicio, fim, titulo, area_id
  from public.semana_base_bloco
  where ciclo_id = v_ciclo and dia = extract(dow from p_data)::int
  order by inicio;
  get diagnostics v_linhas = row_count;
  return v_linhas;
end;
$$;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.fechar_plano_do_dia(date) to authenticated;
grant execute on function public.blocos_da_semana_base(date) to authenticated;
