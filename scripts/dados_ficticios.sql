-- Dados FICTÍCIOS para demonstração: quem quiser conhecer o app sem começar do zero.
-- Nada aqui vem de dados reais.
--
-- Uso: scripts/experimentar.mjs carrega este arquivo num banco local recém-criado.
--
-- Uma pessoa no meio de um ciclo de dez semanas, com Carreira e Saúde em foco. As datas
-- são contadas a partir de hoje, e os registros variam sem random(): no mesmo dia, cada
-- execução gera os mesmos dados.

begin;

do $$
begin
  if exists (select 1 from public.habito) or exists (select 1 from public.tarefa) then
    raise exception 'Este banco já tem conteúdo. Os dados fictícios só entram num banco vazio.';
  end if;
end;
$$;

-- "Acaso" determinístico entre 0 e 1.
create function pg_temp.acaso(n numeric) returns numeric
language sql immutable as $$ select (abs(sin(n * 12.9898) * 43758.5453) - floor(abs(sin(n * 12.9898) * 43758.5453)))::numeric $$;

create function pg_temp.area(p text) returns bigint
language sql stable as $$ select id from public.area where nome = p $$;

create function pg_temp.projeto(p text) returns bigint
language sql stable as $$ select id from public.projeto where nome = p $$;

-- 1. Áreas ---------------------------------------------------------------------------
update public.area a set modo = v.modo, visao = v.visao, padrao_minimo = v.minimo
from (values
  ('Carreira', 'foco',       'Ser referência em dados num time pequeno, com tempo para ensinar.', 'Entregas no prazo e uma conversa por semana com quem usa.'),
  ('Saúde',    'foco',       'Subir a serra a pé sem cansar.',                                    'Dormir bem e me mexer quatro dias na semana.'),
  ('Estudos',  'manutencao', 'Ler por gosto e estudar uma coisa por vez.',                        'Um livro por mês.'),
  ('Finanças', 'manutencao', 'Dinheiro como assunto resolvido, não como preocupação.',             'Contas no automático e uma olhada no mês.'),
  ('Família',  'manutencao', 'Estar presente nas refeições e nos fins de semana.',                 'Almoço de domingo sem celular.'),
  ('Lazer',    'manutencao', 'Voltar a tocar violão em roda de amigos.',                          'Uma tarde livre por semana.')
) as v(nome, modo, visao, minimo)
where a.nome = v.nome;

-- 2. O ciclo: começou há quatro semanas e dura dez -------------------------------------
insert into public.ciclo (nome, inicio, fim, intencao, unica_coisa, planejado_em)
values ('Ciclo de demonstração', inicio_da_semana(hoje()) - 28, inicio_da_semana(hoje()) + 41,
        'Poucas frentes, terminadas.', 'Correr 5 km sem parar', now() - interval '28 days');

insert into public.objetivo (ciclo_id, area_id, titulo, nivel, minimo, por_que, pronto_quando, obstaculos)
select c.id, pg_temp.area(v.area), v.titulo, v.nivel, v.minimo, v.por_que, v.pronto, v.obstaculos
from public.ciclo c, (values
  ('Saúde',    'Correr 5 km sem parar',              'moderado', 'Uma caminhada longa na semana', 'Ter fôlego para as trilhas do meio do ano.',     'Completar 5 km no parque.',                     'Chuva e semanas de entrega.'),
  ('Carreira', 'Colocar o painel de vendas em uso',  'moderado', 'Uma hora de foco na semana',    'O time ainda decide por planilha solta.',        'Três pessoas abrirem o painel toda semana.',    'Pedidos avulsos no meio do caminho.')
) as v(area, titulo, nivel, minimo, por_que, pronto, obstaculos);

-- A semana base, de domingo (0) a sábado (6), sem blocos sobrepostos
insert into public.semana_base_bloco (ciclo_id, dia, inicio, fim, titulo, area_id, para_o_ciclo)
select c.id, d.dia, v.inicio::time, v.fim::time, v.titulo, pg_temp.area(v.area), v.para_o_ciclo
from public.ciclo c, (values
  ('{1,2,3,4,5}'::int[], '09:00', '10:30', 'Trabalho focado',        'Carreira', true),
  ('{1,2,3,4,5}',        '11:00', '12:00', 'Reuniões e mensagens',   'Carreira', false),
  ('{1,2,3,4,5}',        '14:00', '15:30', 'Entregas do dia',        'Carreira', false),
  ('{2,4}',              '18:00', '19:00', 'Corrida no parque',      'Saúde',    true),
  ('{1,3}',              '19:00', '20:00', 'Violão',                 'Lazer',    false),
  ('{6}',                '09:00', '10:30', 'Corrida longa',          'Saúde',    true),
  ('{0}',                '12:00', '14:00', 'Almoço em família',      'Família',  false)
) as v(dias, inicio, fim, titulo, area, para_o_ciclo), unnest(v.dias) as d(dia);

-- 3. Projetos e tarefas ----------------------------------------------------------------
insert into public.projeto (area_id, objetivo_id, nome, resultado, estado, cliente)
select pg_temp.area(v.area), (select id from public.objetivo where titulo = v.objetivo), v.nome, v.resultado, v.estado, v.cliente
from (values
  ('Carreira', 'Colocar o painel de vendas em uso', 'Painel de vendas',     'O time comercial abre o painel em vez da planilha.', 'ativo',     'Loja Exemplo'),
  ('Carreira', null,                                'Guia de métricas',     'Cada número tem uma definição só.',                  'ativo',     null),
  ('Saúde',    'Correr 5 km sem parar',             'Voltar a correr',      '5 km no parque, sem parar.',                         'ativo',     null),
  ('Lazer',    null,                                'Viagem de julho',      'Passagens e pousada reservadas até abril.',          'ativo',     null),
  ('Finanças', null,                                'Trocar de banco',      'Uma conta só, sem tarifa.',                          'algum_dia', null),
  ('Estudos',  null,                                'Curso de estatística', 'Módulos feitos e um resumo de cada um.',              'concluido', null)
) as v(area, objetivo, nome, resultado, estado, cliente);

-- `sprint`: 0 é a atual, -1 a anterior; nulo é backlog. Sem projeto, vale a área.
insert into public.tarefa (titulo, projeto_id, area_id, estado, semana, em_andamento, em_revisao, prioridade)
select v.titulo, pg_temp.projeto(v.projeto), pg_temp.area(v.area), v.estado,
       hoje() + 7 * v.sprint, v.coluna = 'fazendo', v.coluna = 'revisao', v.prioridade
from (values
  ('Validar os totais com o financeiro',      'Painel de vendas', null,       'aberta', 0,    'fazendo', 'alta'),
  ('Escrever a definição de cliente ativo',   'Guia de métricas', null,       'aberta', 0,    'fazendo', 'media'),
  ('Revisar as cores do painel',              'Painel de vendas', null,       'aberta', 0,    'revisao', null),
  ('Mostrar o painel para duas pessoas',      'Painel de vendas', null,       'aberta', 0,    'a_fazer', 'alta'),
  ('Listar as métricas repetidas',            'Guia de métricas', null,       'feita',  0,    '',        null),
  ('Montar a primeira página do painel',      'Painel de vendas', null,       'feita',  -1,   '',        null),
  ('Filtro por região',                       'Painel de vendas', null,       'aberta', null, '',        'baixa'),
  ('Comprar tênis novo',                      'Voltar a correr',  null,       'aberta', 0,    'fazendo', 'media'),
  ('Planilha de treinos',                     'Voltar a correr',  null,       'aberta', 0,    'revisao', null),
  ('Pesquisar pousadas',                      'Viagem de julho',  null,       'aberta', 0,    'a_fazer', null),
  ('Marcar check-up',                         null,               'Saúde',    'aberta', 0,    'a_fazer', 'alta'),
  ('Primeira corrida de 2 km',                'Voltar a correr',  null,       'feita',  0,    '',        null),
  ('Escolher o percurso no parque',           'Voltar a correr',  null,       'feita',  -1,   '',        null),
  ('Ver preço das passagens',                 'Viagem de julho',  null,       'aberta', -1,   'a_fazer', null),
  ('Organizar as fotos do ano',               null,               'Lazer',    'aberta', null, '',        null)
) as v(titulo, projeto, area, estado, sprint, coluna, prioridade);

update public.tarefa set feita_em = feita_em - interval '6 days'
where estado = 'feita' and semana < inicio_da_semana(hoje());

insert into public.tarefa (titulo) values ('Trocar a lâmpada da varanda'), ('Ideia: aula aberta de planilhas');

-- 4. Hábitos e os registros das últimas cinco semanas --------------------------------------
insert into public.habito (area_id, nome, tipo, unidade, comparacao, meta_valor, meta_dias, versao_minima, momento, prioridade, objetivo, ordem)
select pg_temp.area(v.area), v.nome, v.tipo, v.unidade, v.comparacao, v.meta_valor, v.meta_dias, v.minima, v.momento, v.prioridade, v.objetivo, v.ordem
from (values
  ('Saúde',   'Correr ou caminhar',     'sim_nao',    null,       null,         null::numeric, 4,    '15 minutos de caminhada', 'qualquer',   'essencial', 'Chegar aos 5 km sem me machucar.',  1),
  ('Saúde',   'Dormir antes das 23h30', 'sim_nao',    null,       null,         null,          5,    'Luz apagada à meia-noite', 'noite',     'essencial', 'Acordar sem despertador brigando.', 2),
  ('Estudos', 'Leitura',                'quantidade', 'páginas',  'pelo_menos', 15,            5,    'Uma página',               'noite',     'livre',     null,                                3),
  ('Saúde',   'Copos de água',          'quantidade', 'copos',    null,         null,          null, null,                       'qualquer',  'livre',     null,                                4),
  ('Lazer',   'Tocar violão',           'sim_nao',    null,       null,         null,          3,    'Uma música',               'noite',     'livre',     null,                                5),
  ('Saúde',   'Café depois das 16h',    'quantidade', 'xícaras',  'no_maximo',  1,             5,    null,                       'expediente', 'livre',    null,                                6),
  ('Família', 'Jantar sem celular',     'sim_nao',    null,       null,         null,          5,    null,                       'noite',     'livre',     null,                                7)
) as v(area, nome, tipo, unidade, comparacao, meta_valor, meta_dias, minima, momento, prioridade, objetivo, ordem);

-- Ontem e antes: cada hábito tem uma chance própria de ter sido feito. Hoje fica em aberto.
insert into public.habito_registro (habito_id, data, estado, valor)
select h.id, hoje() - n,
       case when h.tipo = 'quantidade' then 'feito'
            when s.a < 0.55 then 'feito'
            when s.a < 0.72 and h.versao_minima is not null then 'minimo'
            else 'nao' end,
       case h.nome when 'Leitura'             then 5 + floor(s.b * 30)
                   when 'Copos de água'       then 4 + floor(s.b * 5)
                   when 'Café depois das 16h' then floor(s.b * 2.4) end
from public.habito h
cross join generate_series(1, 35) as n
cross join lateral (select pg_temp.acaso(h.ordem * 97 + n) as a, pg_temp.acaso(h.ordem * 31 + n * 7) as b) s
where s.a < 0.86;

insert into public.metrica (area_id, nome, unidade, agregacao_semanal, intervalo_max_dias, momento, ordem)
values (pg_temp.area('Saúde'), 'Corrida mais longa', 'km', 'ultimo', 10, 'qualquer', 8);
insert into public.metrica_registro (metrica_id, data, valor)
select m.id, hoje() - v.ha, v.km from public.metrica m, (values (30, 1.0), (23, 1.4), (16, 1.5), (9, 1.8), (2, 2.1)) as v(ha, km);

-- 5. Dias, sessões de foco e blocos ------------------------------------------------------
insert into public.dia (data, destaque, destaque_area_id, destaque_feito)
select hoje() - v.ha, v.texto, pg_temp.area(v.area), v.feito
from (values
  (0, 'Validar os totais com o financeiro', 'Carreira', false),
  (1, 'Primeira corrida de 2 km',           'Saúde',    true),
  (2, 'Rascunho do guia de métricas',       'Carreira', true),
  (3, 'Almoço em família sem pressa',       'Família',  true),
  (5, 'Primeira página do painel',          'Carreira', false),
  (6, 'Resolver o percurso do parque',      'Saúde',    true)
) as v(ha, texto, area, feito);

insert into public.registro (area_id, tipo, data, duracao_min, titulo, resultado)
select pg_temp.area(v.area), v.tipo, hoje() - v.ha, v.minutos, v.titulo, v.resultado
from (values
  ('Carreira', 'foco',   1,  90, 'Modelo do painel de vendas', 'Fechei as medidas de receita.'),
  ('Carreira', 'foco',   2,  60, 'Guia de métricas',           'Doze definições escritas.'),
  ('Estudos',  'estudo', 2,  45, 'Capítulo sobre amostragem',  null),
  ('Carreira', 'foco',   5,  75, 'Primeira página do painel',  'Faltou o filtro de período.'),
  ('Carreira', 'foco',   7,  90, 'Conversa com quem usa',      'Três perguntas que o painel precisa responder.'),
  ('Estudos',  'estudo', 9,  60, 'Curso de estatística',       'Último módulo.'),
  ('Carreira', 'foco',   12, 60, 'Lista de fontes',            null),
  ('Estudos',  'estudo', 15, 50, 'Curso de estatística',       null),
  ('Carreira', 'foco',   19, 80, 'Esboço do painel',           'Duas versões no papel.')
) as v(area, tipo, ha, minutos, titulo, resultado);

select blocos_da_semana_base(hoje());
select blocos_da_semana_base(hoje() + 1);

insert into public.semana (inicio, intencao, revisao) values
  (inicio_da_semana(hoje()),     'Mostrar o painel para alguém de fora do time.', null),
  (inicio_da_semana(hoje()) - 7, 'Terminar a primeira página do painel.', 'Terminei no limite. O filtro ficou para a próxima.');

-- 6. Notas -----------------------------------------------------------------------------
insert into public.nota (titulo, corpo, area_id, projeto_id) values
  ('Perguntas que o painel responde', E'- Quanto vendemos no mês?\n- Que região caiu?\n- Quais clientes pararam de comprar?', null, pg_temp.projeto('Painel de vendas')),
  ('Percursos no parque', E'Volta curta: 1,2 km, plana.\n\nVolta longa: 2,6 km, com uma subida no fim.', null, pg_temp.projeto('Voltar a correr')),
  ('Livros para depois', E'Um romance curto, um de ensaios e aquele de estatística sem fórmulas.', pg_temp.area('Estudos'), null);

-- 7. O Sistema: textos de exemplo, para cada um trocar pelos seus -----------------------------
insert into public.estrategia (area_id, titulo, tipo, chave, pilar, ordem, corpo)
select (select id from public.area where tipo = 'sistema'), v.titulo, v.tipo, v.chave, v.pilar, v.ordem, v.corpo
from (values
  ('Poucas áreas em foco',   'pilar',    'areas_em_foco',   'areas',      1, 'No máximo duas áreas avançam por ciclo. As outras ficam no padrão mínimo, e isso basta.'),
  ('O plano desce de escala', 'pilar',   'plano_em_escalas', 'escalas',   2, 'O ciclo escolhe os objetivos, a sprint escolhe as tarefas e o dia escolhe uma coisa.'),
  ('A única coisa',          'pilar',    'unica_coisa',     'prioridade', 3, 'Se só uma coisa andar hoje, qual faz o dia valer?'),
  ('Tudo tem uma entrada',   'pilar',    'captura',         'captura',    4, 'O que aparece no meio do dia vai para a Entrada. A decisão fica para depois.'),
  ('Sessão de foco',         'processo', 'sessao_de_foco',  'foco',       5, E'- [ ] Escrever o que vai sair da sessão\n- [ ] Celular em outro cômodo\n- [ ] Uma aba só'),
  ('Início do expediente',   'processo', 'ritual_inicio',   'prioridade', 6, E'- [ ] Olhar os blocos do dia\n- [ ] Escolher a única coisa\n- [ ] Abrir só o que ela pede'),
  ('Fim do expediente',      'processo', 'ritual_fim',      'captura',    7, E'- [ ] Esvaziar a Entrada\n- [ ] Mover o que não andou\n- [ ] Escrever a primeira tarefa de amanhã')
) as v(titulo, tipo, chave, pilar, ordem, corpo);

commit;
