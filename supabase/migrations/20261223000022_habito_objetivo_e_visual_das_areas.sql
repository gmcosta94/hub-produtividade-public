-- Objetivo e mínimo do hábito; ícone e cor das áreas (23/12/2026).
--
-- O hábito passa a ter, escritos, o objetivo (o que conta como cumprido) e o
-- mínimo aceitável (versao_minima, o que vale num dia ruim). O registro do
-- dia já distingue os dois ('feito' = objetivo, 'minimo'), e os dois contam
-- para a semana. Sim ou não continua o padrão; quantidade segue possível.
--
-- Cada área ganha ícone e cor editáveis, que antes eram fixos no app.

alter table public.habito add column objetivo text;
comment on column public.habito.objetivo is
  'O que conta como cumprido, escrito (ex.: "2 blocos", "a rotina completa"). Registro feito = objetivo.';
comment on column public.habito.versao_minima is
  'O mínimo aceitável: o que vale num dia ruim. Registro minimo = mínimo; conta para a semana.';

alter table public.area
  add column cor text check (cor ~ '^#[0-9a-fA-F]{6}$'),
  add column icone text;
comment on column public.area.cor is 'Cor da área (#rrggbb). Sem cor, o app usa um cinza.';
comment on column public.area.icone is 'Nome do ícone da área (ver app/src/componentes/Icones.tsx).';

update public.area a
   set cor = v.cor, icone = v.icone
  from (values
    ('Carreira', '#3a6ea5', 'trabalho'),
    ('Estudos',  '#6d55b3', 'livro'),
    ('Saúde',    '#2f8a5f', 'coracao'),
    ('Finanças', '#9c7a12', 'moeda'),
    ('Família',  '#c0573e', 'pessoas'),
    ('Religião', '#9b4f7b', 'cruz'),
    ('Lazer',    '#2c8c99', 'folha')
  ) as v(nome, cor, icone)
 where a.nome = v.nome and a.tipo = 'vida' and a.cor is null;

-- O assistente lê o objetivo junto com o mínimo.
do $$
declare
  f text;
  def text;
begin
  foreach f in array array['assistente_habito', 'contexto_do_assistente', 'assistente_area'] loop
    select pg_get_functiondef(p.oid) into def
      from pg_proc p where p.proname = f and p.pronamespace = 'public'::regnamespace;
    if def is not null and position('''objetivo'', h.objetivo' in def) = 0 then
      execute replace(def, '''versao_minima'', h.versao_minima',
                           '''objetivo'', h.objetivo, ''versao_minima'', h.versao_minima');
    end if;
  end loop;
end;
$$;
