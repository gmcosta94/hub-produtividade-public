-- Seed: estrutura fixa do hub (briefing, seções 3 e 8).
-- Só nomes e estrutura. Nenhum conteúdo pessoal: hábitos, métricas e textos
-- da Constituição vêm de dados/conteudo/ (fora do git).

-- Áreas ----------------------------------------------------------------------
-- Todas começam em manutenção; o modo de cada uma é ajustado no painel.
-- Carreira e Estudos são profissionais (cabem no expediente); as outras, pessoais.
insert into area (nome, tipo, modo, ordem, contexto) values
  ('Carreira',  'vida',    'manutencao', 1,  'profissional'),
  ('Estudos',   'vida',    'manutencao', 2,  'profissional'),
  ('Saúde',     'vida',    'manutencao', 3,  'pessoal'),
  ('Finanças',  'vida',    'manutencao', 4,  'pessoal'),
  ('Família',   'vida',    'manutencao', 5,  'pessoal'),
  ('Religião',  'vida',    'manutencao', 6,  'pessoal'),
  ('Lazer',     'vida',    'manutencao', 7,  'pessoal'),
  ('Sistema',   'sistema', null,         99, 'pessoal');

-- Parâmetros -----------------------------------------------------------------
-- Pontos de partida propostos no projeto; ajustáveis nas revisões.
insert into parametro (chave, valor, unidade, descricao) values
  ('areas_em_foco_max',       2,   'áreas',   'Máximo de áreas em foco num ciclo');
