-- Virada da sprint (24/12/2026): o que está em Fazendo ou Em revisão não volta para
-- o backlog quando a sprint acaba. Continua na mesma coluna da sprint atual, com a
-- marca de que ficou da sprint anterior. O que estava em A fazer volta para o
-- backlog, como antes (semana anterior à sprint olhada = backlog).
--
-- Sem escrita e sem agendamento: a view mostra a tarefa na sprint de hoje e diz de
-- onde ela veio (sobrou_de). Quando a pessoa mexe no cartão, o app grava a sprint
-- nova em tarefa.semana e a marca some.

create or replace view public.v_tarefa with (security_invoker = true) as
with s as (select public.inicio_da_sprint(public.hoje()) as atual)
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
       case when c.atravessa then s.atual else t.semana end as semana,
       t.objetivo_id,
       o.titulo as objetivo,
       t.em_andamento,
       p.cliente,
       t.em_revisao,
       t.prioridade,
       coalesce(a.contexto, t.contexto) as contexto,
       case when c.atravessa then t.semana end as sobrou_de
  from public.tarefa t
  cross join s
  cross join lateral (
    select t.estado = 'aberta'
           and (t.em_andamento or t.em_revisao)
           and t.semana < s.atual as atravessa
  ) c
  left join public.area a on a.id = t.area_id
  left join public.projeto p on p.id = t.projeto_id
  left join public.objetivo o on o.id = t.objetivo_id;

comment on column public.v_tarefa.sobrou_de is
  'Início da sprint de onde veio uma tarefa que estava em Fazendo ou Em revisão quando a sprint acabou; null nas outras.';

revoke all on public.v_tarefa from anon;
grant select on public.v_tarefa to authenticated;
