-- Segunda parte do enxugamento (03/12/2026).
--
-- 1. O dia perde o tamanho (mínimo, normal, cheio) e os espaços de tarefas: os
--    blocos de tempo cobrem isso. As colunas dia.tamanho e tarefa.dia ficam
--    como legado, sem uso nas telas.
-- 2. Os hábitos ficam em duas camadas: em construção (essencial) e rotina
--    (livre). Rotina tem meta à vista, sem cobrança. O antigo "base" vira rotina.
-- 3. O ciclo perde a capacidade (horas por nível, margem, horas livres) e o
--    limite de objetivos por área. Ficam os três limites da Constituição.
-- 4. Sprint: o degrau entre o ciclo e o dia tem 1 ou 2 semanas, escolhido no
--    ciclo. As tarefas da sprint gravam em tarefa.semana o início da sprint.

-- 1. Dia sem espaços ----------------------------------------------------------

delete from public.parametro where chave = 'espacos_extras_dia';

CREATE OR REPLACE FUNCTION public.arrumar_tarefa()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare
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

  -- Fazendo não tem trava: passar de fazendo_max é permitido, e o quadro
  -- avisa a sobrecarga. Em revisão não conta para esse limite.

  return new;
end;
$function$;

-- 2. Hábitos em duas camadas -------------------------------------------------

update public.habito set prioridade = 'livre' where prioridade = 'base';
alter table public.habito drop constraint habito_prioridade_check;
alter table public.habito
  add constraint habito_prioridade_check check (prioridade in ('essencial', 'livre'));

comment on column public.habito.prioridade is
  'Camada do hábito: essencial = em construção (limite habitos_essenciais_max), livre = rotina.';

create or replace view public.v_area_painel with (security_invoker = true) as
 SELECT id,
    nome,
    modo,
    padrao_minimo,
    rever_em,
    ordem,
    ( SELECT count(*) AS count
           FROM habito h
          WHERE h.area_id = a.id AND h.ativo) AS habitos,
    ( SELECT count(*) AS count
           FROM v_habito_registro r
             JOIN habito h ON h.id = r.habito_id
          WHERE h.area_id = a.id AND r.conta AND r.semana = inicio_da_semana(hoje())) AS marcacoes_na_semana,
    ( SELECT count(*) AS count
           FROM projeto p
          WHERE p.area_id = a.id AND p.estado = 'ativo'::text) AS projetos_ativos,
    ( SELECT count(*) AS count
           FROM tarefa t
          WHERE t.area_id = a.id AND t.estado = 'aberta'::text) AS tarefas_abertas,
    ( SELECT count(*) AS count
           FROM nota n
          WHERE n.area_id = a.id AND NOT n.arquivada) AS notas,
    ( SELECT COALESCE(sum(r.duracao_min), 0::bigint) AS "coalesce"
           FROM registro r
          WHERE r.area_id = a.id AND r.duracao_min IS NOT NULL AND inicio_da_semana(r.data) = inicio_da_semana(hoje())) AS minutos_na_semana,
    ( SELECT string_agg(o.titulo, ' · '::text ORDER BY o.id) AS string_agg
           FROM objetivo o
             JOIN v_ciclo_atual c ON c.id = o.ciclo_id
          WHERE o.area_id = a.id AND o.estado = 'ativo'::text) AS objetivos,
    ( SELECT count(*) AS count
           FROM habito h
          WHERE h.area_id = a.id AND h.ativo AND h.prioridade = 'livre'::text) AS habitos_de_base,
    ( SELECT count(*) AS count
           FROM habito h
             JOIN v_habito_semana w ON w.habito_id = h.id AND w.semana = inicio_da_semana(hoje())
          WHERE h.area_id = a.id AND h.ativo AND h.prioridade = 'livre'::text AND h.meta_dias IS NOT NULL AND w.dias_que_contam >= w.meta_ajustada) AS habitos_de_base_cumpridos,
    visao,
    visao_em
   FROM area a
  WHERE ativa AND tipo = 'vida'::text;

update public.proposta set valor = 'livre' where tipo = 'peso_do_habito' and valor = 'base' and estado = 'pendente';

CREATE OR REPLACE FUNCTION public.decidir_proposta(p_id bigint, p_aceitar boolean, p_motivo text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare
  p public.proposta;
  v_linhas int := 1;
begin
  select * into p from public.proposta where id = p_id for update;
  if not found then
    raise exception 'Proposta não encontrada.';
  end if;
  if p.estado <> 'pendente' then
    raise exception 'Esta proposta já foi decidida.';
  end if;

  if not p_aceitar then
    update public.proposta
       set estado = 'recusada', motivo_da_recusa = nullif(trim(p_motivo), ''), decidida_em = now()
     where id = p_id;
    return;
  end if;

  case p.tipo
    when 'peso_do_habito' then
      if p.valor not in ('essencial', 'livre') then
        raise exception 'Peso inválido na proposta.';
      end if;
      update public.habito set prioridade = p.valor where id = p.alvo_id and ativo;
      get diagnostics v_linhas = row_count;
    when 'meta_do_habito' then
      if coalesce(p.valor, '') !~ '^[1-7]?$' then
        raise exception 'Meta inválida na proposta.';
      end if;
      update public.habito set meta_dias = nullif(p.valor, '')::smallint where id = p.alvo_id and ativo;
      get diagnostics v_linhas = row_count;
    when 'nivel_do_objetivo' then
      if p.valor not in ('leve', 'moderado', 'intenso') then
        raise exception 'Nível inválido na proposta.';
      end if;
      update public.objetivo set nivel = p.valor where id = p.alvo_id and estado = 'ativo';
      get diagnostics v_linhas = row_count;
    when 'estado_do_projeto' then
      if p.valor not in ('ativo', 'pausado', 'concluido') then
        raise exception 'Estado inválido na proposta.';
      end if;
      update public.projeto set estado = p.valor where id = p.alvo_id;
      get diagnostics v_linhas = row_count;
    when 'modo_da_area' then
      if p.valor not in ('foco', 'manutencao', 'pausa') then
        raise exception 'Modo inválido na proposta.';
      end if;
      update public.area
         set modo = p.valor, rever_em = case when p.valor = 'pausa' then rever_em end
       where id = p.alvo_id and tipo = 'vida';
      get diagnostics v_linhas = row_count;
    else
      null;  -- livre e para_o_ciclo: aceitar só registra
  end case;

  if v_linhas = 0 then
    raise exception 'O item desta proposta não existe mais ou já mudou.';
  end if;

  update public.proposta set estado = 'aceita', decidida_em = now() where id = p_id;
end;
$function$;

-- 3. Ciclo sem capacidade -----------------------------------------------------

drop trigger if exists objetivo_limite_por_area on public.objetivo;
drop function if exists public.conferir_objetivos_da_area();

delete from public.parametro
 where chave in ('horas_nivel_leve', 'horas_nivel_moderado', 'horas_nivel_intenso',
                 'margem_capacidade', 'objetivos_por_area_max', 'foco_duracao_minima_min');

-- A conferência do plano olha só o que a Constituição pede: a única coisa e
-- os três limites (áreas em foco, hábitos em construção, projetos ativos).
create or replace function public.conferir_ciclo(p_ciclo bigint)
returns jsonb
language sql
stable
set search_path = public
as $$
  with
  par as (select jsonb_object_agg(chave, valor) as p from public.parametro),
  c as (select * from public.ciclo where id = p_ciclo),
  obj as (select * from public.objetivo where ciclo_id = p_ciclo and estado = 'ativo'),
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
    select 5, 'projetos_ativos', 'Projetos pessoais ativos',
           (select count(*) from public.projeto where estado = 'ativo' and cliente is null),
           (par.p->>'projetos_ativos_max')::numeric,
           (select count(*) from public.projeto where estado = 'ativo' and cliente is null)
             <= (par.p->>'projetos_ativos_max')::numeric,
           null
    from par
    union all
    select 6, 'projetos_total', 'Projetos ativos no total',
           (select count(*) from public.projeto where estado = 'ativo'),
           (par.p->>'projetos_total_max')::numeric,
           (select count(*) from public.projeto where estado = 'ativo')
             <= (par.p->>'projetos_total_max')::numeric,
           null
    from par
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'chave', chave, 'titulo', titulo, 'valor', valor, 'limite', limite,
           'ok', coalesce(ok, false), 'texto', texto) order by ordem), '[]'::jsonb)
  from linhas
  where exists (select 1 from c);
$$;

-- 4. Sprint de 1 ou 2 semanas -----------------------------------------------

alter table public.ciclo
  add column semanas_por_sprint smallint not null default 1 check (semanas_por_sprint in (1, 2));

comment on column public.ciclo.semanas_por_sprint is
  'Tamanho da sprint neste ciclo: 1 ou 2 semanas, contadas a partir da semana em que o ciclo começa.';

create or replace view public.v_ciclo_atual with (security_invoker = true) as
  select c.*
    from public.ciclo c
   where c.encerrado_em is null and public.hoje() between c.inicio and c.fim
   order by c.inicio desc
   limit 1;

-- O início da sprint que contém o dia. Sem ciclo, ou com sprint de 1 semana,
-- é o início da semana. Com 2 semanas, as sprints contam a partir da semana
-- em que o ciclo começa, e a última não passa do fim do ciclo.
create or replace function public.sprint_de(p_dia date)
returns jsonb
language sql
stable
set search_path = public
as $$
  with c as (
    select inicio, fim, semanas_por_sprint as n
      from public.ciclo
     where public.inicio_da_semana(p_dia)
           between public.inicio_da_semana(inicio) and public.inicio_da_semana(fim)
     order by inicio desc
     limit 1
  ),
  s as (
    select case when c.n = 2 then
             public.inicio_da_semana(c.inicio)
             + (((public.inicio_da_semana(p_dia) - public.inicio_da_semana(c.inicio)) / 14) * 14)
           end as inicio,
           c.fim
      from c
  )
  select case
    when s.inicio is null then
      jsonb_build_object('inicio', public.inicio_da_semana(p_dia),
                         'fim', public.inicio_da_semana(p_dia) + 6, 'semanas', 1)
    else
      jsonb_build_object('inicio', s.inicio,
                         'fim', least(s.inicio + 13, public.inicio_da_semana(s.fim) + 6),
                         'semanas', case when least(s.inicio + 13, public.inicio_da_semana(s.fim) + 6) - s.inicio > 6
                                         then 2 else 1 end)
    end
  from (select 1) um left join s on true;
$$;

create or replace function public.inicio_da_sprint(p_dia date)
returns date
language sql
stable
set search_path = public
as $$
  select (public.sprint_de(p_dia)->>'inicio')::date;
$$;

-- Projetos e a revisão olham a sprint, não a semana solta.
create or replace view public.v_projeto with (security_invoker = true) as
 SELECT p.id,
    p.nome,
    p.resultado,
    p.estado,
    p.area_id,
    a.nome AS area,
    p.objetivo_id,
    o.titulo AS objetivo,
    ( SELECT count(*) AS count
           FROM tarefa t
          WHERE t.projeto_id = p.id AND (t.estado = ANY (ARRAY['entrada'::text, 'aberta'::text]))) AS tarefas_abertas,
    ( SELECT count(*) AS count
           FROM tarefa t
          WHERE t.projeto_id = p.id AND t.estado = 'feita'::text) AS tarefas_feitas,
    ( SELECT count(*) AS count
           FROM nota n
          WHERE n.projeto_id = p.id AND NOT n.arquivada) AS notas,
    p.criado_em,
    p.cliente,
    ( SELECT count(*) AS count
           FROM tarefa t
          WHERE t.projeto_id = p.id AND t.estado = 'aberta'::text AND t.semana = inicio_da_sprint(hoje())) AS tarefas_na_semana,
    p.atualizado_em
   FROM projeto p
     JOIN area a ON a.id = p.area_id
     LEFT JOIN objetivo o ON o.id = p.objetivo_id;

CREATE OR REPLACE FUNCTION public.revisao_da_semana(p_semana date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  with s as (
    select public.inicio_da_semana(coalesce(p_semana, public.hoje())) as ini
  )
  select jsonb_build_object(
    'semana', (select jsonb_build_object('inicio', ini, 'fim', ini + 6) from s),
    'parametros', (select jsonb_object_agg(chave, valor) from public.parametro),
    'areas', (
      select jsonb_agg(jsonb_build_object(
        'area', nome, 'modo', modo, 'padrao_minimo', padrao_minimo, 'objetivos', objetivos,
        'habitos', habitos, 'marcacoes_na_semana', marcacoes_na_semana,
        'habitos_de_base', habitos_de_base, 'habitos_de_base_cumpridos', habitos_de_base_cumpridos,
        'projetos_ativos', projetos_ativos, 'tarefas_abertas', tarefas_abertas,
        'minutos_de_foco_e_estudo', minutos_na_semana) order by ordem)
      from public.v_area_painel),
    'ciclo', (
      select jsonb_build_object(
        'nome', c.nome, 'inicio', c.inicio, 'fim', c.fim, 'intencao', c.intencao,
        'unica_coisa', c.unica_coisa, 'horas_livres', c.horas_livres,
        'objetivos', (
          select jsonb_agg(jsonb_build_object(
            'area', a.nome, 'titulo', o.titulo, 'nivel', o.nivel, 'minimo', o.minimo, 'estado', o.estado,
            'por_que', o.por_que, 'pronto_quando', o.pronto_quando, 'obstaculos', o.obstaculos))
          from public.objetivo o join public.area a on a.id = o.area_id
          where o.ciclo_id = c.id))
      from public.v_ciclo_atual c),
    'plano_da_semana', (
      select jsonb_build_object('intencao', w.intencao, 'revisao', w.revisao)
      from public.semana w, s where w.inicio = public.inicio_da_sprint(s.ini)),
    'dias', (
      select jsonb_agg(jsonb_build_object(
        'data', d.data, 'tamanho', d.tamanho, 'destaque', d.destaque,
        'destaque_feito', d.destaque_feito,
        'ritual_de_inicio', d.inicio_em is not null,
        'ritual_de_fim', d.encerrado_em is not null) order by d.data)
      from public.dia d, s where d.data between s.ini and s.ini + 6),
    'habitos', (
      select jsonb_agg(jsonb_build_object(
        'habito', h.nome, 'area', a.nome, 'peso', h.prioridade, 'meta_dias', h.meta_dias,
        'dias_que_contam', coalesce(w.dias_que_contam, 0),
        'dias_no_minimo', coalesce(w.dias_no_minimo, 0),
        'dias_dispensados', coalesce(w.dias_dispensados, 0),
        'soma', w.soma, 'unidade', h.unidade)
        order by array_position(array['essencial', 'base', 'livre'], h.prioridade), a.ordem, h.ordem)
      from public.habito h
      join public.area a on a.id = h.area_id
      cross join s
      left join public.v_habito_semana w on w.habito_id = h.id and w.semana = s.ini
      where h.ativo),
    'foco', (
      select jsonb_agg(jsonb_build_object(
        'tipo', f.tipo, 'minutos', f.minutos, 'sessoes', f.sessoes,
        'minutos_profundos', f.minutos_profundos))
      from public.v_foco_semana f, s where f.semana = s.ini),
    'tarefas', (
      select jsonb_build_object(
        'na_entrada', count(*) filter (where t.estado = 'entrada'),
        'abertas', count(*) filter (where t.estado = 'aberta'),
        'feitas_na_semana', coalesce(jsonb_agg(jsonb_build_object(
            'titulo', t.titulo, 'area', t.area, 'projeto', t.projeto)) filter (
          where t.estado = 'feita'
            and (t.feita_em at time zone 'America/Sao_Paulo')::date between s.ini and s.ini + 6), '[]'::jsonb))
      from public.v_tarefa t cross join s),
    'projetos_ativos', (
      select jsonb_agg(jsonb_build_object(
        'projeto', p.nome, 'area', p.area, 'objetivo', p.objetivo, 'resultado', p.resultado,
        'tarefas_abertas', p.tarefas_abertas, 'tarefas_feitas', p.tarefas_feitas, 'notas', p.notas))
      from public.v_projeto p where p.estado = 'ativo'),
    'notas_mexidas_na_semana', (
      select jsonb_agg(jsonb_build_object('titulo', n.titulo, 'categoria', n.categoria, 'area', n.area, 'projeto', n.projeto))
      from public.v_nota n, s
      where (n.atualizado_em at time zone 'America/Sao_Paulo')::date between s.ini and s.ini + 6),
    'emendas_na_semana', (
      select jsonb_agg(jsonb_build_object('texto', e.titulo, 'motivo', v.motivo, 'quando', v.criado_em))
      from public.estrategia_versao v join public.estrategia e on e.id = v.estrategia_id, s
      where (v.criado_em at time zone 'America/Sao_Paulo')::date between s.ini and s.ini + 6)
  );
$function$;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.sprint_de(date) to authenticated;
grant execute on function public.inicio_da_sprint(date) to authenticated;
grant execute on function public.conferir_ciclo(bigint) to authenticated;
