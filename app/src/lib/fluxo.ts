import type { Tela } from './dados'

// O Sistema em duas partes: os pilares (o quê) e as técnicas (o como). O mapa
// mostra como as peças do hub se ligam; cada peça serve a um pilar.

export type IdDoPilar = 'areas' | 'escalas' | 'prioridade' | 'captura' | 'foco' | 'para'

export const PILARES: { id: IdDoPilar; nome: string; autor: string }[] = [
  { id: 'areas', nome: 'Áreas da vida', autor: 'Ali Abdaal' },
  { id: 'escalas', nome: 'Plano em escalas', autor: 'Cal Newport' },
  { id: 'prioridade', nome: 'A Única Coisa', autor: 'Gary Keller' },
  { id: 'captura', nome: 'Captura', autor: 'David Allen' },
  { id: 'foco', nome: 'Trabalho focado', autor: 'Cal Newport' },
  { id: 'para', nome: 'PARA', autor: 'Tiago Forte' },
]

// Os limites da Constituição, em três grupos. Os outros parâmetros do banco
// não aparecem no Sistema.
export const LIMITES: { titulo: string; ajuda: string; chaves: string[] }[] = [
  {
    titulo: 'Trabalho em andamento',
    ajuda:
      'Cada contexto tem os seus: o profissional cabe no expediente, o pessoal nas horas fora dele. Não trava: acima do número, o quadro fica vermelho (ou amarelo, no total de projetos profissionais).',
    chaves: [
      'fazendo_profissional_max',
      'projetos_profissionais_max',
      'projetos_por_cliente_max',
      'fazendo_pessoal_max',
      'projetos_pessoais_max',
    ],
  },
  {
    titulo: 'Áreas em foco',
    ajuda: 'Trava: o ciclo não aceita mais áreas em foco do que isto.',
    chaves: ['areas_em_foco_max'],
  },
  {
    titulo: 'Hábitos em construção',
    ajuda: 'Trava: para adotar um novo, outro passa para a rotina.',
    chaves: ['habitos_essenciais_max'],
  },
]

export type IdDoElo =
  'visao' | 'ciclo' | 'semana' | 'dia' | 'foco' | 'areas' | 'habitos' | 'projetos' | 'notas' | 'tarefas' | 'captura'

export type Elo = {
  id: IdDoElo
  nome: string
  titulo: string
  faz: string
  pilar: IdDoPilar
  // Prática ligada às peças (amarelo no mapa), e não uma peça com dados próprios.
  pratica?: boolean
  ligacoes: { com: IdDoElo; como: string }[]
  parametros: string[]
  tela?: Tela
}

export const ELOS: Record<IdDoElo, Elo> = {
  visao: {
    id: 'visao',
    nome: 'Visão',
    titulo: 'Visão de longo prazo',
    faz: 'Como cada área está daqui a alguns anos. É o Norte: cada ciclo começa relendo a visão.',
    pilar: 'escalas',
    ligacoes: [
      { com: 'areas', como: 'cada área guarda a sua visão' },
      { com: 'ciclo', como: 'o ciclo pergunta o que mais a aproxima' },
    ],
    parametros: [],
    tela: 'plano',
  },
  ciclo: {
    id: 'ciclo',
    nome: 'Ciclo',
    titulo: 'Plano do ciclo',
    faz: 'Um período de um mês a um semestre, com poucas áreas em foco, a única coisa do ciclo, os objetivos e os hábitos em construção.',
    pilar: 'escalas',
    ligacoes: [
      { com: 'visao', como: 'parte dela; a revisão do ciclo volta a ela' },
      { com: 'projetos', como: 'cada objetivo vira um ou mais projetos' },
      { com: 'habitos', como: 'escolhe os hábitos em construção' },
      { com: 'semana', como: 'a sprint puxa o que serve ao ciclo' },
    ],
    parametros: ['areas_em_foco_max', 'habitos_essenciais_max'],
    tela: 'plano',
  },
  semana: {
    id: 'semana',
    nome: 'Sprint',
    titulo: 'Sprint (1 ou 2 semanas)',
    faz: 'O quadro das tarefas: Backlog, A fazer, Fazendo, Em revisão e Feito. O tamanho se escolhe no ciclo. A revisão ao fechar alimenta a seguinte e sobe para o ciclo.',
    pilar: 'escalas',
    ligacoes: [
      { com: 'ciclo', como: 'puxa os objetivos e a única coisa' },
      { com: 'tarefas', como: 'traz as tarefas para o quadro' },
      { com: 'dia', como: 'cada dia sai da sprint' },
    ],
    parametros: ['fazendo_profissional_max', 'fazendo_pessoal_max'],
    tela: 'plano',
  },
  dia: {
    id: 'dia',
    nome: 'Dia',
    titulo: 'Plano do dia',
    faz: 'A única coisa de hoje e os blocos de tempo, que podem atender a tarefas da sprint. Os rituais de início e de fim abrem e fecham o dia.',
    pilar: 'escalas',
    ligacoes: [
      { com: 'semana', como: 'sai da sprint; o que sobra volta para ela' },
      { com: 'tarefas', como: 'um bloco pode atender a uma tarefa' },
      { com: 'foco', como: 'as sessões acontecem dentro dos blocos' },
    ],
    parametros: [],
    tela: 'hoje',
  },
  foco: {
    id: 'foco',
    nome: 'Sessões de foco',
    titulo: 'Sessões de foco',
    faz: 'O trabalho concentrado, com escopo antes e revisão no fim, registrado por área.',
    pilar: 'foco',
    pratica: true,
    ligacoes: [{ com: 'dia', como: 'acontecem dentro dos blocos do dia' }],
    parametros: [],
    tela: 'foco',
  },
  areas: {
    id: 'areas',
    nome: 'Áreas',
    titulo: 'Áreas da vida',
    faz: 'Tudo no hub pertence a uma área. Cada uma tem visão, estratégia, hábitos e notas, e um modo no ciclo: foco, manutenção ou pausa.',
    pilar: 'areas',
    ligacoes: [
      { com: 'visao', como: 'cada área guarda a sua visão' },
      { com: 'habitos', como: 'cada hábito é de uma área' },
      { com: 'notas', como: 'é o A do PARA' },
    ],
    parametros: ['areas_em_foco_max'],
    tela: 'areas',
  },
  habitos: {
    id: 'habitos',
    nome: 'Hábitos',
    titulo: 'Hábitos',
    faz: 'Os poucos em construção, escolhidos no ciclo, e os da rotina, registrados sem cobrança. Um hábito em construção que vira rotina abre a vaga.',
    pilar: 'areas',
    ligacoes: [
      { com: 'areas', como: 'cada hábito é de uma área' },
      { com: 'ciclo', como: 'o ciclo escolhe os em construção' },
    ],
    parametros: ['habitos_essenciais_max'],
    tela: 'habitos',
  },
  projetos: {
    id: 'projetos',
    nome: 'Projetos',
    titulo: 'Projetos',
    faz: 'Um resultado com fim, de uma área: Algum dia, Ativos e Concluídos. Profissional e pessoal ficam em quadros separados, cada um com o seu limite de ativos; no profissional, cada cliente também.',
    pilar: 'para',
    ligacoes: [
      { com: 'ciclo', como: 'servem a um objetivo do ciclo' },
      { com: 'tarefas', como: 'se dividem em tarefas' },
      { com: 'notas', como: 'reúnem as notas do projeto' },
      { com: 'captura', como: 'um item da entrada pode virar projeto' },
    ],
    parametros: ['projetos_profissionais_max', 'projetos_por_cliente_max', 'projetos_pessoais_max'],
    tela: 'tarefas',
  },
  notas: {
    id: 'notas',
    nome: 'Notas',
    titulo: 'Notas',
    faz: 'Cada nota fica em projeto, área, recurso ou arquivo, conforme o que está ligado a ela.',
    pilar: 'para',
    ligacoes: [
      { com: 'projetos', como: 'é o P do PARA' },
      { com: 'areas', como: 'é o A do PARA' },
      { com: 'captura', como: 'um item da entrada pode virar nota' },
    ],
    parametros: [],
    tela: 'notas',
  },
  tarefas: {
    id: 'tarefas',
    nome: 'Tarefas',
    titulo: 'Tarefas',
    faz: 'A próxima ação, de um projeto ou de uma área. Desce para a sprint e para os blocos do dia; o que não foi feito sobe de volta.',
    pilar: 'escalas',
    ligacoes: [
      { com: 'projetos', como: 'pertencem a um projeto ou a uma área' },
      { com: 'semana', como: 'são escolhidas para a sprint' },
      { com: 'dia', como: 'um bloco do dia atende a uma tarefa' },
      { com: 'captura', como: 'chegam pela entrada' },
    ],
    parametros: ['fazendo_profissional_max', 'fazendo_pessoal_max'],
    tela: 'tarefas',
  },
  captura: {
    id: 'captura',
    nome: 'Captura',
    titulo: 'Captura',
    faz: 'Uma entrada só para tirar da cabeça o que aparece. Depois, cada item vira tarefa, projeto ou nota, é feito na hora ou descartado.',
    pilar: 'captura',
    pratica: true,
    ligacoes: [
      { com: 'tarefas', como: 'vira tarefa' },
      { com: 'projetos', como: 'vira projeto' },
      { com: 'notas', como: 'vira nota' },
    ],
    parametros: [],
    tela: 'tarefas',
  },
}

// O desenho: escalas do plano à esquerda, as peças à direita.
const COLUNA = [8, 136, 264]
const LINHA = [8, 76, 144, 212, 280, 348]
export const CAIXA = { largura: 108, altura: 38 }
export const TAMANHO_DO_MAPA = { largura: 380, altura: 394 }

export const POSICAO: Record<IdDoElo, { x: number; y: number }> = {
  visao: { x: COLUNA[0], y: LINHA[0] },
  areas: { x: COLUNA[2], y: LINHA[0] },
  ciclo: { x: COLUNA[0], y: LINHA[1] },
  habitos: { x: COLUNA[1], y: LINHA[1] },
  projetos: { x: COLUNA[1], y: LINHA[2] },
  notas: { x: COLUNA[2], y: LINHA[2] },
  semana: { x: COLUNA[0], y: LINHA[3] },
  tarefas: { x: COLUNA[1], y: LINHA[3] },
  dia: { x: COLUNA[0], y: LINHA[4] },
  captura: { x: COLUNA[2], y: LINHA[4] },
  foco: { x: COLUNA[1], y: LINHA[5] },
}

const x0 = (id: IdDoElo) => POSICAO[id].x
const x1 = (id: IdDoElo) => POSICAO[id].x + CAIXA.largura
const y0 = (id: IdDoElo) => POSICAO[id].y
const y1 = (id: IdDoElo) => POSICAO[id].y + CAIXA.altura
const ym = (id: IdDoElo) => POSICAO[id].y + CAIXA.altura / 2
const P = 3 // folga para a ponta da seta

// tipo: unica = passa pela pergunta da Única Coisa; revisao = a revisão sobe;
// liga = ligação entre as peças. dupla = seta nas duas pontas.
export type Seta = { de: IdDoElo; para: IdDoElo; tipo: 'unica' | 'revisao' | 'liga'; dupla?: boolean; d: string }

// Uma escala desce para a seguinte (roxo) e a revisão sobe (tracejado).
const escala = (de: IdDoElo, para: IdDoElo): Seta[] => [
  { de, para, tipo: 'unica', d: `M${x0(de) + 40} ${y1(de)} L${x0(de) + 40} ${y0(para) - P}` },
  { de: para, para: de, tipo: 'revisao', d: `M${x0(de) + 68} ${y0(para)} L${x0(de) + 68} ${y1(de) + P}` },
]

export const SETAS: Seta[] = [
  ...escala('visao', 'ciclo'),
  ...escala('ciclo', 'semana'),
  ...escala('semana', 'dia'),
  {
    de: 'visao',
    para: 'areas',
    tipo: 'liga',
    dupla: true,
    d: `M${x1('visao') + P} ${ym('visao')} L${x0('areas') - P} ${ym('areas')}`,
  },
  {
    de: 'areas',
    para: 'habitos',
    tipo: 'liga',
    d: `M${x0('areas') + 26} ${y1('areas')} L${x0('areas') + 26} ${ym('habitos')} L${x1('habitos') + P} ${ym('habitos')}`,
  },
  {
    de: 'areas',
    para: 'notas',
    tipo: 'liga',
    d: `M${x0('areas') + 70} ${y1('areas')} L${x0('areas') + 70} ${y0('notas') - P}`,
  },
  {
    de: 'ciclo',
    para: 'habitos',
    tipo: 'unica',
    d: `M${x1('ciclo')} ${ym('ciclo') - 6} L${x0('habitos') - P} ${ym('habitos') - 6}`,
  },
  {
    de: 'ciclo',
    para: 'projetos',
    tipo: 'unica',
    d: `M${x1('ciclo')} ${y1('ciclo') - 8} L${x1('ciclo') + 10} ${y1('ciclo') - 8} L${x1('ciclo') + 10} ${ym('projetos')} L${x0('projetos') - P} ${ym('projetos')}`,
  },
  {
    de: 'projetos',
    para: 'notas',
    tipo: 'liga',
    dupla: true,
    d: `M${x1('projetos') + P} ${ym('projetos') - 6} L${x0('notas') - P} ${ym('notas') - 6}`,
  },
  {
    de: 'projetos',
    para: 'tarefas',
    tipo: 'unica',
    d: `M${x0('projetos') + 54} ${y1('projetos')} L${x0('projetos') + 54} ${y0('tarefas') - P}`,
  },
  {
    de: 'semana',
    para: 'tarefas',
    tipo: 'unica',
    d: `M${x1('semana')} ${ym('semana') - 7} L${x0('tarefas') - P} ${ym('tarefas') - 7}`,
  },
  {
    de: 'tarefas',
    para: 'semana',
    tipo: 'revisao',
    d: `M${x0('tarefas')} ${ym('tarefas') + 7} L${x1('semana') + P} ${ym('semana') + 7}`,
  },
  {
    de: 'dia',
    para: 'tarefas',
    tipo: 'unica',
    d: `M${x1('dia')} ${ym('dia') - 6} L${x0('tarefas') + 24} ${ym('dia') - 6} L${x0('tarefas') + 24} ${y1('tarefas') + P}`,
  },
  {
    de: 'tarefas',
    para: 'dia',
    tipo: 'revisao',
    d: `M${x0('tarefas') + 40} ${y1('tarefas')} L${x0('tarefas') + 40} ${ym('dia') + 6} L${x1('dia') + P} ${ym('dia') + 6}`,
  },
  {
    de: 'captura',
    para: 'tarefas',
    tipo: 'liga',
    d: `M${x0('captura')} ${ym('captura')} L${x0('tarefas') + 84} ${ym('captura')} L${x0('tarefas') + 84} ${y1('tarefas') + P}`,
  },
  {
    de: 'captura',
    para: 'projetos',
    tipo: 'liga',
    d: `M${x0('captura') + 26} ${y0('captura')} L${x0('captura') + 26} ${ym('projetos') + 8} L${x1('projetos') + P} ${ym('projetos') + 8}`,
  },
  {
    de: 'captura',
    para: 'notas',
    tipo: 'liga',
    d: `M${x0('captura') + 70} ${y0('captura')} L${x0('captura') + 70} ${y1('notas') + P}`,
  },
  {
    de: 'dia',
    para: 'foco',
    tipo: 'liga',
    d: `M${x0('dia') + 20} ${y1('dia')} L${x0('dia') + 20} ${ym('foco')} L${x0('foco') - P} ${ym('foco')}`,
  },
]

// As vizinhas de cada tela, mostradas sob o título: nenhuma tela fica solta.
// "nome" é como a vizinha se chama vista desta tela (o Plano pode ser o ciclo
// ou a sprint); "como" diz a ligação.
export const VIZINHAS: Record<Tela, { tela: Tela; nome: string; como: string }[]> = {
  hoje: [
    { tela: 'plano', nome: 'Sprint', como: 'o dia sai da sprint' },
    { tela: 'habitos', nome: 'Hábitos', como: 'os hábitos se marcam no dia' },
    { tela: 'foco', nome: 'Foco', como: 'as sessões acontecem nos blocos' },
  ],
  habitos: [
    { tela: 'areas', nome: 'Áreas', como: 'cada hábito é de uma área' },
    { tela: 'plano', nome: 'Ciclo', como: 'o ciclo escolhe os em construção' },
    { tela: 'hoje', nome: 'Hoje', como: 'marcados no dia' },
  ],
  tarefas: [
    { tela: 'plano', nome: 'Sprint', como: 'o mesmo quadro da sprint' },
    { tela: 'areas', nome: 'Áreas', como: 'cada projeto é de uma área' },
    { tela: 'notas', nome: 'Notas', como: 'projetos guardam notas' },
  ],
  notas: [
    { tela: 'areas', nome: 'Áreas', como: 'é o A do PARA' },
    { tela: 'tarefas', nome: 'Projetos', como: 'é o P do PARA' },
  ],
  areas: [
    { tela: 'plano', nome: 'Ciclo', como: 'o ciclo põe poucas em foco' },
    { tela: 'habitos', nome: 'Hábitos', como: 'cada área tem os seus' },
    { tela: 'tarefas', nome: 'Projetos', como: 'cada área tem os seus' },
    { tela: 'notas', nome: 'Notas', como: 'cada área tem as suas' },
  ],
  plano: [
    { tela: 'sistema', nome: 'Constituição', como: 'segue os pilares e os limites' },
    { tela: 'areas', nome: 'Áreas', como: 'o ciclo escolhe o foco' },
    { tela: 'hoje', nome: 'Hoje', como: 'a sprint desce para o dia' },
  ],
  assistente: [
    { tela: 'plano', nome: 'Sprint', como: 'revisa a sprint' },
    { tela: 'sistema', nome: 'Constituição', como: 'lê os pilares e os limites' },
  ],
  sistema: [
    { tela: 'plano', nome: 'Plano', como: 'executa as escalas' },
    { tela: 'areas', nome: 'Áreas', como: 'o primeiro pilar' },
    { tela: 'hoje', nome: 'Hoje', como: 'onde tudo acontece' },
  ],
  foco: [
    { tela: 'hoje', nome: 'Hoje', como: 'as sessões começam no dia' },
    { tela: 'areas', nome: 'Áreas', como: 'cada sessão é de uma área' },
  ],
}
