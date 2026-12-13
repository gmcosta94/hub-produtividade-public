-- Profissional e pessoal (12/12/2026).
--
-- O quadro de tarefas e o de projetos mostram um contexto por vez, trocado
-- por um switch. O contexto vem da área (Carreira e Estudos são
-- profissionais); tarefa sem área guarda o seu. Cada contexto tem os seus
-- limites: os profissionais cabem no expediente, os pessoais nas horas fora
-- dele, que são menos.

-- Área -----------------------------------------------------------------------
alter table public.area
  add column contexto text not null default 'pessoal'
    check (contexto in ('profissional', 'pessoal'));
comment on column public.area.contexto is
  'profissional (no expediente) ou pessoal. Separa os quadros de tarefas e de projetos e os seus limites.';

update public.area set contexto = 'profissional'
 where tipo = 'vida' and nome in ('Carreira', 'Estudos');

-- Tarefa ---------------------------------------------------------------------
-- Com área ou projeto, o contexto é o da área (a view lê de lá). Sem área,
-- vale o da própria tarefa, que é o do quadro onde ela foi criada.
alter table public.tarefa
  add column contexto text not null default 'pessoal'
    check (contexto in ('profissional', 'pessoal'));
comment on column public.tarefa.contexto is
  'Contexto da tarefa sem área. Com área, o gatilho copia o da área e a view v_tarefa lê o da área.';

update public.tarefa t set contexto = a.contexto from public.area a where a.id = t.area_id;

create or replace function public.arrumar_tarefa()
returns trigger
language plpgsql
as $$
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

  -- A área dá o contexto.
  if new.area_id is not null then
    select contexto into new.contexto from public.area where id = new.area_id;
  end if;

  if new.estado = 'feita' then
    if tg_op = 'INSERT' or old.estado <> 'feita' then
      new.feita_em := now();
    end if;
  else
    new.feita_em := null;
  end if;

  -- A semana gravada é sempre o início da sprint. O app pode mandar qualquer
  -- dia dela; o dia (legado), se houver, manda.
  if new.dia is not null then
    new.semana := public.inicio_da_sprint(new.dia);
  elsif new.semana is not null then
    new.semana := public.inicio_da_sprint(new.semana);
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

  -- Fazendo não tem trava: passar do limite do contexto é permitido, e o
  -- quadro avisa a sobrecarga. Em revisão não conta para esse limite.

  return new;
end;
$$;

create or replace view public.v_tarefa with (security_invoker = true) as
select t.id,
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
       t.prioridade,
       coalesce(a.contexto, t.contexto) as contexto
  from public.tarefa t
  left join public.area a on a.id = t.area_id
  left join public.projeto p on p.id = t.projeto_id
  left join public.objetivo o on o.id = t.objetivo_id;

-- Projeto: o contexto é sempre o da área.
create or replace view public.v_projeto with (security_invoker = true) as
select p.id,
       p.nome,
       p.resultado,
       p.estado,
       p.area_id,
       a.nome as area,
       p.objetivo_id,
       o.titulo as objetivo,
       (select count(*) from public.tarefa t
         where t.projeto_id = p.id and t.estado in ('entrada', 'aberta')) as tarefas_abertas,
       (select count(*) from public.tarefa t
         where t.projeto_id = p.id and t.estado = 'feita') as tarefas_feitas,
       (select count(*) from public.nota n
         where n.projeto_id = p.id and not n.arquivada) as notas,
       p.criado_em,
       p.cliente,
       (select count(*) from public.tarefa t
         where t.projeto_id = p.id and t.estado = 'aberta'
           and t.semana = public.inicio_da_sprint(public.hoje())) as tarefas_na_semana,
       p.atualizado_em,
       a.contexto
  from public.projeto p
  join public.area a on a.id = p.area_id
  left join public.objetivo o on o.id = p.objetivo_id;

revoke all on public.v_tarefa, public.v_projeto from anon;
grant select on public.v_tarefa, public.v_projeto to authenticated;

-- Limites por contexto ---------------------------------------------------------
-- Fazendo: o limite que existia passa a ser o profissional; o pessoal é menor.
-- Projetos: o total vira o total profissional (sem os pessoais, que têm o seu),
-- e "pessoais" passa a contar os projetos das áreas pessoais.
update public.parametro
   set valor = greatest(valor - coalesce((select valor from public.parametro
                                           where chave = 'projetos_ativos_max'), 0), 1),
       chave = 'projetos_profissionais_max',
       descricao = 'Projetos profissionais ativos'
 where chave = 'projetos_total_max';

update public.parametro
   set chave = 'projetos_pessoais_max', descricao = 'Projetos pessoais ativos'
 where chave = 'projetos_ativos_max';

update public.parametro
   set chave = 'fazendo_profissional_max', descricao = 'Tarefas em Fazendo (profissional)'
 where chave = 'fazendo_max';

insert into public.parametro (chave, valor, unidade, descricao)
select 'fazendo_pessoal_max', 2, 'tarefas', 'Tarefas em Fazendo (pessoal)'
 where not exists (select 1 from public.parametro where chave = 'fazendo_pessoal_max');

update public.parametro
   set descricao = 'Projetos profissionais ativos por cliente'
 where chave = 'projetos_por_cliente_max';

-- A conferência do ciclo olha os projetos de cada contexto.
create or replace function public.conferir_ciclo(p_ciclo bigint)
returns jsonb
language sql
stable
set search_path to 'public'
as $$
  with
  par as (select jsonb_object_agg(chave, valor) as p from public.parametro),
  c as (select * from public.ciclo where id = p_ciclo),
  obj as (select * from public.objetivo where ciclo_id = p_ciclo and estado = 'ativo'),
  ativos as (
    select a.contexto from public.projeto p join public.area a on a.id = p.area_id where p.estado = 'ativo'
  ),
  linhas as (
    select 1 as ordem, 'unica_coisa' as chave, 'A única coisa do ciclo' as titulo,
           null::numeric as valor, null::numeric as limite,
           (select coalesce(unica_coisa, '') <> '' from c) as ok,
           case when (select coalesce(unica_coisa, '') <> '' from c) then 'Definida.'
                else 'Falta escrever a única coisa do ciclo.' end as texto
    union all
    select 2, 'areas_em_foco', 'Áreas em foco',
           (select count(*) from public.area where tipo = 'vida' and ativa and modo = 'foco'),
           (par.p->>'areas_em_foco_max')::numeric,
           (select count(*) from public.area where tipo = 'vida' and ativa and modo = 'foco')
             between 1 and (par.p->>'areas_em_foco_max')::numeric,
           null
    from par
    union all
    select 3, 'objetivos_fora_do_foco', 'Objetivos em áreas fora do foco',
           (select count(*) from obj o join public.area a on a.id = o.area_id where a.modo <> 'foco'),
           0,
           (select count(*) from obj o join public.area a on a.id = o.area_id where a.modo <> 'foco') = 0,
           'Área fora do foco pede hábito de rotina, não objetivo.'
    union all
    select 4, 'habitos_essenciais', 'Hábitos em construção',
           (select count(*) from public.habito where ativo and prioridade = 'essencial'),
           (par.p->>'habitos_essenciais_max')::numeric,
           (select count(*) from public.habito where ativo and prioridade = 'essencial')
             <= (par.p->>'habitos_essenciais_max')::numeric,
           null
    from par
    union all
    select 5, 'projetos_profissionais', 'Projetos profissionais ativos',
           (select count(*) from ativos where contexto = 'profissional'),
           (par.p->>'projetos_profissionais_max')::numeric,
           (select count(*) from ativos where contexto = 'profissional')
             <= (par.p->>'projetos_profissionais_max')::numeric,
           null
    from par
    union all
    select 6, 'projetos_pessoais', 'Projetos pessoais ativos',
           (select count(*) from ativos where contexto = 'pessoal'),
           (par.p->>'projetos_pessoais_max')::numeric,
           (select count(*) from ativos where contexto = 'pessoal')
             <= (par.p->>'projetos_pessoais_max')::numeric,
           null
    from par
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'chave', chave, 'titulo', titulo, 'valor', valor, 'limite', limite,
           'ok', coalesce(ok, false), 'texto', texto) order by ordem), '[]'::jsonb)
  from linhas
  where exists (select 1 from c);
$$;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.conferir_ciclo(bigint) to authenticated;
