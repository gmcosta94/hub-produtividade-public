-- Seed: estrutura fixa do hub (briefing, seções 3 e 8).
-- Só nomes e estrutura. Nenhum conteúdo pessoal: hábitos, métricas e textos
-- da Constituição vêm de dados/conteudo/ (fora do git).

-- Áreas ----------------------------------------------------------------------
-- Todas começam em manutenção; o modo de cada uma é ajustado no painel.
-- Carreira e Estudos são profissionais (cabem no expediente); as outras, pessoais.
insert into area (nome, tipo, modo, ordem, contexto, cor, icone) values
  ('Carreira',  'vida',    'manutencao', 1,  'profissional', '#3a6ea5', 'trabalho'),
  ('Estudos',   'vida',    'manutencao', 2,  'profissional', '#6d55b3', 'livro'),
  ('Saúde',     'vida',    'manutencao', 3,  'pessoal',      '#2f8a5f', 'coracao'),
  ('Finanças',  'vida',    'manutencao', 4,  'pessoal',      '#9c7a12', 'moeda'),
  ('Família',   'vida',    'manutencao', 5,  'pessoal',      '#c0573e', 'pessoas'),
  ('Religião',  'vida',    'manutencao', 6,  'pessoal',      '#9b4f7b', 'cruz'),
  ('Lazer',     'vida',    'manutencao', 7,  'pessoal',      '#2c8c99', 'folha'),
  ('Sistema',   'sistema', null,         99, 'pessoal',      null,      null);

-- Parâmetros -----------------------------------------------------------------
-- Pontos de partida propostos no projeto; ajustáveis nas revisões.
insert into parametro (chave, valor, unidade, descricao) values
  ('areas_em_foco_max',       2,   'áreas',   'Máximo de áreas em foco num ciclo');
