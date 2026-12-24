import { useEffect, useState, type DragEvent, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { corDaArea } from '../lib/areas'
import { Folha } from '../componentes/Folha'
import { hoje, inicioDaSemana } from '../lib/datas'
import { useSprint } from '../lib/sprint'
import { textoDoErro, useAreas, useConsulta, type Area, type Ir } from '../lib/dados'
import { FolhaDaTarefa, NavegarSprint, QuadroDaSemana, type PedidoDeTarefa } from './Semana'
import { CAMPOS_DA_TAREFA, colunaDa, type Tarefa } from '../lib/tarefas'
import { useObjetivosDoCiclo, type ObjetivoDoCiclo } from '../lib/objetivos'
import { Dica, TituloDaTela, TituloDoBloco } from '../componentes/Titulos'
import { SwitchDeContexto } from '../componentes/SwitchDeContexto'
import { NOME_DO_CONTEXTO, emGrupos, useContexto, type Contexto } from '../lib/contexto'

type EstadoDoProjeto = 'algum_dia' | 'ativo' | 'pausado' | 'concluido'
type Projeto = {
  id: number
  nome: string
  resultado: string | null
  estado: EstadoDoProjeto
  area_id: number
  area: string
  objetivo_id: number | null
  objetivo: string | null
  cliente: string | null
  contexto: Contexto
  tarefas_abertas: number
  tarefas_feitas: number
  tarefas_na_semana: number
  notas: number
}
type ColunaDeProjeto = 'algum_dia' | 'ativo' | 'concluido'
type Parametro = { chave: string; valor: number }

const COLUNAS_DE_PROJETO: { id: ColunaDeProjeto; nome: string; ajuda: string }[] = [
  {
    id: 'algum_dia',
    nome: 'Algum dia',
    ajuda: 'Ideias e projetos que ainda não começaram, e os pausados. Sem limite.',
  },
  { id: 'ativo', nome: 'Ativos', ajuda: 'O compromisso de agora.' },
  { id: 'concluido', nome: 'Concluídos', ajuda: 'O arquivo.' },
]
const CAMPOS = CAMPOS_DA_TAREFA
const colunaDoProjeto = (p: Projeto): ColunaDeProjeto =>
  p.estado === 'ativo' ? 'ativo' : p.estado === 'concluido' ? 'concluido' : 'algum_dia'

// Projetos e Tarefas: a entrada para decidir, o quadro de projetos e o quadro
// da semana (o mesmo do Plano). Com projetoId, mostra a página do projeto.
export function Tarefas({ projetoId, ir }: { projetoId?: number; ir: Ir }) {
  const areas = useAreas()
  const ciclo = useConsulta<{ id: number } | null>(() => supabase.from('v_ciclo_atual').select('id').maybeSingle())
  const objetivos = useObjetivosDoCiclo(ciclo.dados?.id)
  const projetos = useConsulta<Projeto[]>(() => supabase.from('v_projeto').select('*').order('nome'))
  const [versao, setVersao] = useState(0)
  const mexeu = () => setVersao((v) => v + 1)
  const [aba, setAba] = useState<Aba>(abaGuardada)
  const escolherAba = (a: Aba) => {
    localStorage.setItem(CHAVE_DA_ABA, a)
    setAba(a)
  }
  // Quantos itens esperam decisão na entrada: o contador da aba.
  const entrada = useConsulta<{ id: number }[]>(
    () => supabase.from('tarefa').select('id').eq('estado', 'entrada'),
    [versao],
  )
  const [contados, setContados] = useState<number | null>(null)
  const naEntrada = aba === 'entrada' && contados !== null ? contados : (entrada.dados?.length ?? 0)

  if (projetoId !== undefined) {
    const projeto = (projetos.dados ?? []).find((p) => p.id === projetoId)
    if (!projeto) return <main>{projetos.carregou && <p className="vazio">Projeto não encontrado.</p>}</main>
    return (
      <main>
        <PaginaDoProjeto
          projeto={projeto}
          areas={areas}
          objetivos={objetivos.dados ?? []}
          ir={ir}
          aoMudar={projetos.recarregar}
        />
      </main>
    )
  }

  return (
    <main>
      <TituloDaTela tela="tarefas" ir={ir} lado={<SwitchDeContexto />}>
        Projetos e Tarefas
      </TituloDaTela>
      <div className="abas-da-tela" role="tablist" aria-label="Partes de Projetos e Tarefas">
        {ABAS.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            aria-selected={aba === a.id}
            className={aba === a.id ? 'ativa' : undefined}
            onClick={() => escolherAba(a.id)}
          >
            {a.nome}
            {a.id === 'entrada' && naEntrada > 0 && <span className="contador-ambar">{naEntrada}</span>}
          </button>
        ))}
      </div>
      {aba === 'entrada' && (
        <Entrada
          areas={areas}
          objetivos={objetivos.dados ?? []}
          projetos={(projetos.dados ?? []).filter((x) => x.estado === 'ativo')}
          ir={ir}
          versao={versao}
          aoContar={setContados}
          aoMudar={() => {
            projetos.recarregar()
            mexeu()
          }}
        />
      )}
      {aba === 'projetos' && (
        <QuadroDeProjetos
          projetos={projetos.dados ?? []}
          areas={areas}
          objetivos={objetivos.dados ?? []}
          ir={ir}
          aoMudar={() => {
            projetos.recarregar()
            mexeu()
          }}
        />
      )}
      {aba === 'sprint' && (
        <TarefasDaSemana
          objetivos={objetivos.dados ?? []}
          areas={areas}
          ir={ir}
          versao={versao}
          aoMudar={projetos.recarregar}
        />
      )}
    </main>
  )
}

// As três partes da tela, uma por vez (a escolhida fica guardada no aparelho).
type Aba = 'sprint' | 'projetos' | 'entrada'
const ABAS: { id: Aba; nome: string }[] = [
  { id: 'sprint', nome: 'Sprint' },
  { id: 'projetos', nome: 'Projetos' },
  { id: 'entrada', nome: 'Entrada' },
]
const CHAVE_DA_ABA = 'tarefas.aba'
function abaGuardada(): Aba {
  const a = localStorage.getItem(CHAVE_DA_ABA)
  return a === 'projetos' || a === 'entrada' ? a : 'sprint'
}

// ── Entrada ─────────────────────────────────────────────────────────────────
// O que foi capturado e ainda não foi decidido. Cada item vira tarefa, projeto
// ou nota, é feito na hora (se leva menos de 2 minutos) ou é descartado.

function Entrada({
  areas,
  objetivos,
  projetos,
  ir,
  versao,
  aoContar,
  aoMudar,
}: {
  areas: Area[]
  objetivos: ObjetivoDoCiclo[]
  projetos: Projeto[]
  ir: Ir
  versao: number
  aoContar: (n: number) => void
  aoMudar: () => void
}) {
  const itens = useConsulta<Tarefa[]>(
    () => supabase.from('v_tarefa').select(CAMPOS).eq('estado', 'entrada').order('criado_em'),
    [versao],
  )
  const [decidindo, setDecidindo] = useState<{ item: Tarefa; como: 'tarefa' | 'projeto' } | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const lista = itens.dados ?? []
  useEffect(() => {
    if (itens.carregou) aoContar(lista.length)
  }, [itens.carregou, lista.length, aoContar])
  // O banco leva qualquer dia da sprint para o início dela.
  const sprint = useSprint(hoje())
  const semana = sprint.dados?.inicio ?? inicioDaSemana(hoje())

  async function capturar(titulo: string) {
    const { error } = await supabase.from('tarefa').insert({ titulo })
    setErro(error ? textoDoErro(error, 'Não foi possível guardar.') : null)
    itens.recarregar()
    return !error
  }

  async function mudar(item: Tarefa, mudanca: Record<string, unknown>) {
    const { error } = await supabase.from('tarefa').update(mudanca).eq('id', item.id)
    setErro(error ? textoDoErro(error, 'Não foi possível decidir o item.') : null)
    itens.recarregar()
    aoMudar()
  }

  async function virarNota(item: Tarefa) {
    const { data, error } = await supabase
      .from('nota')
      .insert({ titulo: item.titulo, corpo: item.detalhe ?? '', area_id: item.area_id })
      .select('id')
      .single()
    if (error || !data) return setErro('Não foi possível criar a nota.')
    await supabase.from('tarefa').delete().eq('id', item.id)
    ir({ tela: 'notas', id: data.id })
  }

  return (
    <section className="bloco primeiro faixa-entrada">
      <TituloDoBloco
        icone="entrada"
        ajuda="Decida cada item: vira tarefa, projeto ou nota; se leva menos de 2 minutos, faça e marque feito; se não serve, descarte."
      >
        Entrada <small>{lista.length === 0 ? 'vazia' : lista.length}</small>
      </TituloDoBloco>
      <Captura rotulo="Capturar uma tarefa ou ideia" aoCriar={capturar} />
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      {lista.length > 0 && (
        <ul className="lista itens-da-entrada">
          {lista.map((item) => (
            <li key={item.id}>
              <span className="item">
                <span>{item.titulo}</span>
                {item.detalhe && <small>{item.detalhe}</small>}
              </span>
              <span className="decisoes" role="group" aria-label={`Decidir: ${item.titulo}`}>
                <button type="button" className="chip-botao" onClick={() => setDecidindo({ item, como: 'tarefa' })}>
                  Tarefa
                </button>
                <button type="button" className="chip-botao" onClick={() => setDecidindo({ item, como: 'projeto' })}>
                  Projeto
                </button>
                <button type="button" className="chip-botao" onClick={() => virarNota(item)}>
                  Nota
                </button>
                <button
                  type="button"
                  className="chip-botao"
                  title="Leva menos de 2 minutos: faça agora"
                  onClick={() => mudar(item, { estado: 'feita', semana })}
                >
                  Feito
                </button>
                <button type="button" className="link" onClick={() => mudar(item, { estado: 'descartada' })}>
                  descartar
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {decidindo?.como === 'tarefa' && (
        <FolhaDaTarefa
          inicio={semana}
          fim={sprint.dados?.fim}
          tarefa={decidindo.item}
          colunaInicial="backlog"
          objetivoInicial={null}
          objetivos={objetivos}
          projetos={projetos}
          areas={areas}
          aoFechar={() => setDecidindo(null)}
          aoSalvar={() => {
            setDecidindo(null)
            itens.recarregar()
            aoMudar()
          }}
        />
      )}
      {decidindo?.como === 'projeto' && (
        <FolhaDoProjeto
          projeto={null}
          nomeInicial={decidindo.item.titulo}
          estadoInicial="algum_dia"
          areas={areas}
          objetivos={objetivos}
          aoFechar={() => setDecidindo(null)}
          aoSalvar={async () => {
            await supabase.from('tarefa').delete().eq('id', decidindo.item.id)
            setDecidindo(null)
            itens.recarregar()
            aoMudar()
          }}
        />
      )}
    </section>
  )
}

// ── Quadro de projetos ──────────────────────────────────────────────────────
// Algum dia · Ativos · Concluídos, do contexto à vista. Cada contexto tem o
// seu limite de ativos; no profissional, cada cliente também.

function QuadroDeProjetos({
  projetos,
  areas,
  objetivos,
  ir,
  aoMudar,
}: {
  projetos: Projeto[]
  areas: Area[]
  objetivos: ObjetivoDoCiclo[]
  ir: Ir
  aoMudar: () => void
}) {
  const parametros = useConsulta<Parametro[]>(() =>
    supabase
      .from('parametro')
      .select('chave, valor')
      .in('chave', ['projetos_pessoais_max', 'projetos_por_cliente_max', 'projetos_profissionais_max']),
  )
  const contexto = useContexto()
  const profissional = contexto === 'profissional'
  const [arrastando, setArrastando] = useState<number | null>(null)
  const [novo, setNovo] = useState<ColunaDeProjeto | null>(null)
  const [verConcluidos, setVerConcluidos] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const p = (chave: string, padrao: number) =>
    Number((parametros.dados ?? []).find((x) => x.chave === chave)?.valor ?? padrao)
  // Um contexto por vez, como no quadro da sprint.
  const doContexto = projetos.filter((x) => x.contexto === contexto)
  const porColuna = (c: ColunaDeProjeto) => doContexto.filter((x) => colunaDoProjeto(x) === c)
  const ativos = porColuna('ativo')
  // Cada contexto tem o seu total. No profissional, cada cliente também tem
  // limite (sem diferença de maiúsculas).
  const limiteTotal = profissional ? p('projetos_profissionais_max', 4) : p('projetos_pessoais_max', 2)
  const limiteDoCliente = p('projetos_por_cliente_max', 2)
  const clientes = new Map<string, { nome: string; n: number }>()
  if (profissional)
    for (const x of ativos) {
      if (!x.cliente) continue
      const chave = x.cliente.toLowerCase()
      const f = clientes.get(chave) ?? { nome: x.cliente, n: 0 }
      f.n++
      clientes.set(chave, f)
    }
  // Os limites não travam (o banco aceita): acima deles o quadro avisa. No
  // pessoal, o total é o limite da frente (vermelho); no profissional, o
  // cliente acima fica vermelho e o total, amarelo.
  const acima = [...clientes.values()].filter((f) => f.n > limiteDoCliente)
  const clientesAcima = new Set([...clientes.entries()].filter(([, f]) => f.n > limiteDoCliente).map(([c]) => c))
  const totalAcima = ativos.length > limiteTotal
  const sobrecarga = acima.length > 0 || (!profissional && totalAcima)
  const atencao = profissional && totalAcima

  async function mover(projeto: Projeto, para: ColunaDeProjeto) {
    if (colunaDoProjeto(projeto) === para) return
    const { error } = await supabase.from('projeto').update({ estado: para }).eq('id', projeto.id)
    setErro(error ? textoDoErro(error, 'Não foi possível mover o projeto.') : null)
    aoMudar()
  }

  function soltar(e: DragEvent, para: ColunaDeProjeto) {
    e.preventDefault()
    const projeto = projetos.find((x) => x.id === arrastando)
    setArrastando(null)
    if (projeto) mover(projeto, para)
  }

  return (
    <section className="bloco faixa-projetos">
      <TituloDoBloco icone="projetos">Projetos</TituloDoBloco>
      <p className="ajuda">
        {NOME_DO_CONTEXTO[contexto]}, ativos:{' '}
        {[...clientes.entries()].map(([chave, f]) => (
          <span key={chave} className={clientesAcima.has(chave) ? 'frente-acima' : undefined}>
            {f.nome} {f.n} de {limiteDoCliente} ·{' '}
          </span>
        ))}
        <span className={totalAcima ? (profissional ? 'total-acima' : 'frente-acima') : undefined}>
          {profissional && clientes.size > 0 ? 'total ' : ''}
          {ativos.length} de {limiteTotal}
        </span>
        . Projeto ativo sem tarefa na sprint fica marcado: falta a próxima ação.
      </p>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <div className="quadro-de-projetos">
        {COLUNAS_DE_PROJETO.map((c) => {
          const lista = porColuna(c.id)
          const recolhida = c.id === 'concluido' && !verConcluidos
          return (
            <section
              key={c.id}
              className={`coluna-da-semana coluna-de-projetos${arrastando !== null ? ' recebe' : ''}${
                c.id === 'ativo' && sobrecarga ? ' sobrecarregada' : c.id === 'ativo' && atencao ? ' em-atencao' : ''
              }`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => soltar(e, c.id)}
            >
              <h3 className="cabeca-da-coluna">
                {c.id === 'ativo' && sobrecarga ? `${c.nome}: sobrecarga` : c.nome}
                <small>{c.id === 'ativo' ? `${lista.length} de ${limiteTotal}` : lista.length}</small>
              </h3>
              {c.id === 'ativo' && acima.length > 0 && (
                <p className="aviso-de-sobrecarga" role="status">
                  {acima.map((f) => `${f.nome}: ${f.n} de ${limiteDoCliente}`).join(' · ')}. Pause ou conclua um projeto
                  desse cliente antes de ativar outro.
                </p>
              )}
              {c.id === 'ativo' && !profissional && totalAcima && (
                <p className="aviso-de-sobrecarga" role="status">
                  {ativos.length} projetos pessoais ativos, acima dos {limiteTotal}. Pause ou conclua um antes de ativar
                  outro.
                </p>
              )}
              {c.id === 'ativo' && atencao && (
                <p className="aviso-de-atencao" role="status">
                  {ativos.length} projetos profissionais ativos, acima dos {limiteTotal}. Vale pausar algum para não
                  espalhar a atenção.
                </p>
              )}
              {recolhida ? (
                lista.length > 0 && (
                  <button type="button" className="link" onClick={() => setVerConcluidos(true)}>
                    Ver os {lista.length} concluídos
                  </button>
                )
              ) : (
                <ul className="cartoes-da-coluna">
                  {lista.map((x) => (
                    <li key={x.id}>
                      <button
                        type="button"
                        className={`cartao-da-tarefa cartao-de-projeto${x.estado === 'concluido' ? ' feita' : ''}`}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', String(x.id))
                          e.dataTransfer.effectAllowed = 'move'
                          setArrastando(x.id)
                        }}
                        onDragEnd={() => setArrastando(null)}
                        onClick={() => ir({ tela: 'tarefas', id: x.id })}
                      >
                        <span className="titulo-da-tarefa">
                          {x.cliente && (
                            <small
                              className={
                                x.estado === 'ativo' && clientesAcima.has(x.cliente.toLowerCase())
                                  ? 'chip excesso'
                                  : 'chip neutro'
                              }
                            >
                              {x.cliente}
                            </small>
                          )}
                          {x.nome}
                        </span>
                        <small>
                          <i className="ponto-da-area" style={{ background: corDaArea(x.area) }} />
                          {[x.area, x.objetivo, x.estado === 'pausado' && 'pausado'].filter(Boolean).join(' · ')}
                        </small>
                        {x.estado === 'ativo' && (
                          <small className={x.tarefas_na_semana === 0 ? 'sem-proxima-acao' : undefined}>
                            {x.tarefas_na_semana === 0
                              ? 'sem próxima ação nesta sprint'
                              : `${x.tarefas_na_semana} ${x.tarefas_na_semana === 1 ? 'tarefa' : 'tarefas'} na sprint`}
                          </small>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {c.id !== 'concluido' && (
                <button type="button" className="nova-na-coluna botao-fantasma" onClick={() => setNovo(c.id)}>
                  + novo projeto
                </button>
              )}
            </section>
          )
        })}
      </div>

      {novo && (
        <FolhaDoProjeto
          projeto={null}
          estadoInicial={novo}
          areas={areas}
          objetivos={objetivos}
          aoFechar={() => setNovo(null)}
          aoSalvar={() => {
            setNovo(null)
            aoMudar()
          }}
        />
      )}
    </section>
  )
}

// ── Tarefas da sprint ────────────────────────────────────────────────────────

function TarefasDaSemana({
  objetivos,
  areas,
  ir,
  versao,
  aoMudar,
}: {
  objetivos: ObjetivoDoCiclo[]
  areas: Area[]
  ir: Ir
  versao: number
  aoMudar: () => void
}) {
  const [dia, setDia] = useState(hoje())
  const sprint = useSprint(dia)
  if (!sprint.dados) return null
  return (
    <section className="bloco faixa-tarefas">
      <div className="linha-do-quadro">
        <NavegarSprint sprint={sprint.dados} aoMudar={setDia} />
        <Dica>
          O mesmo quadro do Plano: o que muda aqui muda lá. Arraste um cartão entre as colunas, ou toque nele para mudar
          ou excluir. O dia se arruma nos blocos de Hoje.
        </Dica>
        <button type="button" className="link planejar" onClick={() => ir({ tela: 'plano' })}>
          Planejar no Plano ›
        </button>
      </div>
      <QuadroDaSemana
        inicio={sprint.dados.inicio}
        fim={sprint.dados.fim}
        objetivos={objetivos}
        areas={areas}
        ir={ir}
        versao={versao}
        avisoDaEntrada={false}
        aoMudar={aoMudar}
      />
    </section>
  )
}

// ── Página do projeto ───────────────────────────────────────────────────────

function PaginaDoProjeto({
  projeto,
  areas,
  objetivos,
  ir,
  aoMudar,
}: {
  projeto: Projeto
  areas: Area[]
  objetivos: ObjetivoDoCiclo[]
  ir: Ir
  aoMudar: () => void
}) {
  const tarefas = useConsulta<Tarefa[]>(
    () =>
      supabase
        .from('v_tarefa')
        .select(CAMPOS)
        .eq('projeto_id', projeto.id)
        .in('estado', ['entrada', 'aberta', 'feita'])
        .order('criado_em'),
    [projeto.id],
  )
  const notas = useConsulta<{ id: number; titulo: string }[]>(
    () =>
      supabase
        .from('v_nota')
        .select('id, titulo')
        .eq('projeto_id', projeto.id)
        .eq('arquivada', false)
        .order('atualizado_em', { ascending: false }),
    [projeto.id],
  )
  const [editando, setEditando] = useState<Tarefa | PedidoDeTarefa | null>(null)
  const [editandoProjeto, setEditandoProjeto] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const sprint = useSprint(hoje())
  const semana = sprint.dados?.inicio ?? inicioDaSemana(hoje())
  const fim = sprint.dados?.fim ?? semana
  const naSprint = (t: Tarefa) => Boolean(t.semana && t.semana >= semana && t.semana <= fim)
  const abertas = (tarefas.dados ?? []).filter((t) => t.estado !== 'feita')
  const feitas = (tarefas.dados ?? []).filter((t) => t.estado === 'feita')
  const coluna = colunaDoProjeto(projeto)

  async function mudarEstado(estado: EstadoDoProjeto) {
    const { error } = await supabase.from('projeto').update({ estado }).eq('id', projeto.id)
    setErro(error ? textoDoErro(error, 'Não foi possível mudar o projeto.') : null)
    aoMudar()
  }

  async function criarTarefa(titulo: string) {
    const { error } = await supabase.from('tarefa').insert({ titulo, projeto_id: projeto.id, estado: 'aberta' })
    setErro(error ? textoDoErro(error, 'Não foi possível criar a tarefa.') : null)
    tarefas.recarregar()
    aoMudar()
    return !error
  }

  async function marcar(t: Tarefa) {
    const { error } = await supabase
      .from('tarefa')
      .update(t.estado === 'feita' ? { estado: 'aberta' } : { estado: 'feita', semana: t.semana ?? semana })
      .eq('id', t.id)
    setErro(error ? textoDoErro(error, 'Não foi possível mudar a tarefa.') : null)
    tarefas.recarregar()
    aoMudar()
  }

  async function novaNota() {
    const { data, error } = await supabase
      .from('nota')
      .insert({ titulo: `${projeto.nome}: anotações`, projeto_id: projeto.id })
      .select('id')
      .single()
    if (error || !data) return setErro('Não foi possível criar a nota.')
    ir({ tela: 'notas', id: data.id })
  }

  const ondeEsta = (t: Tarefa) =>
    t.estado === 'entrada'
      ? 'na entrada'
      : naSprint(t)
        ? (t.em_revisao ? 'em revisão' : t.em_andamento ? 'fazendo' : 'nesta sprint') +
          (t.sobrou_de ? ', ficou de sprint anterior' : '')
        : t.semana
          ? 'ficou de sprint anterior'
          : 'no backlog'

  return (
    <>
      <button type="button" className="link voltar" onClick={() => ir({ tela: 'tarefas' })}>
        ‹ Projetos e Tarefas
      </button>
      <h1 className="titulo-tela">
        {projeto.cliente && <small className="chip neutro">{projeto.cliente}</small>} {projeto.nome}
      </h1>
      <p className="ajuda">
        Projeto de{' '}
        <button type="button" className="link" onClick={() => ir({ tela: 'areas', id: projeto.area_id })}>
          {projeto.area}
        </button>
        {' · '}
        {projeto.estado === 'ativo'
          ? 'ativo'
          : projeto.estado === 'concluido'
            ? 'concluído'
            : projeto.estado === 'pausado'
              ? 'pausado'
              : 'algum dia'}
        {projeto.objetivo && ` · serve ao objetivo "${projeto.objetivo}"`}
        {' · '}
        <button type="button" className="link" onClick={() => setEditandoProjeto(true)}>
          editar
        </button>
      </p>
      {projeto.resultado && <p>Acaba quando: {projeto.resultado}</p>}
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      <div className="colunas larga-estreita">
        <div className="coluna">
          <section className="bloco primeiro">
            <TituloDoBloco icone="tarefas">
              Tarefas · {abertas.length} abertas, {feitas.length} feitas
            </TituloDoBloco>
            {projeto.estado === 'ativo' && !abertas.some(naSprint) && (
              <p className="ajuda aviso">Sem próxima ação nesta sprint. Qual é o próximo passo?</p>
            )}
            {(tarefas.dados ?? []).length > 0 && (
              <ul className="lista">
                {[...abertas, ...feitas].map((t) => (
                  <li key={t.id}>
                    <input
                      type="checkbox"
                      aria-label={t.estado === 'feita' ? `Reabrir ${t.titulo}` : `Concluir ${t.titulo}`}
                      checked={t.estado === 'feita'}
                      onChange={() => marcar(t)}
                    />
                    <button type="button" className="item" onClick={() => setEditando(t)}>
                      <span className={t.estado === 'feita' ? 'riscado' : undefined}>{t.titulo}</span>
                      <small>{t.estado === 'feita' ? 'feita' : ondeEsta(t)}</small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Captura rotulo="Nova tarefa deste projeto (vai para o backlog)" aoCriar={criarTarefa} />
          </section>
        </div>
        <div className="coluna">
          <section className="bloco primeiro">
            <TituloDoBloco icone="notas">Notas do projeto</TituloDoBloco>
            {(notas.dados ?? []).length > 0 && (
              <ul className="lista">
                {(notas.dados ?? []).map((n) => (
                  <li key={n.id}>
                    <button type="button" className="item" onClick={() => ir({ tela: 'notas', id: n.id })}>
                      <span>{n.titulo}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p>
              <button type="button" className="botao" onClick={novaNota}>
                Nova nota do projeto
              </button>
            </p>
          </section>
          <section className="bloco">
            <h2 className="titulo-bloco">Estado</h2>
            <div className="botoes">
              {coluna !== 'ativo' && (
                <button type="button" className="botao" onClick={() => mudarEstado('ativo')}>
                  Ativar
                </button>
              )}
              {coluna === 'ativo' && (
                <button type="button" className="botao" onClick={() => mudarEstado('pausado')}>
                  Pausar (volta para Algum dia)
                </button>
              )}
              {coluna !== 'concluido' && (
                <button type="button" className="botao" onClick={() => mudarEstado('concluido')}>
                  Concluir
                </button>
              )}
            </div>
          </section>
        </div>
      </div>

      {editando && (
        <FolhaDaTarefa
          key={'id' in editando ? editando.id : 'nova'}
          inicio={semana}
          fim={fim}
          tarefa={'id' in editando ? editando : null}
          colunaInicial={'id' in editando ? colunaDa(editando, semana, fim) : editando.coluna}
          objetivoInicial={'id' in editando ? editando.objetivo_id : null}
          projetoInicial={projeto.id}
          objetivos={objetivos}
          projetos={[
            {
              id: projeto.id,
              nome: projeto.nome,
              area_id: projeto.area_id,
              objetivo_id: projeto.objetivo_id,
              cliente: projeto.cliente,
            },
          ]}
          areas={areas}
          aoFechar={() => setEditando(null)}
          aoSalvar={() => {
            setEditando(null)
            tarefas.recarregar()
            aoMudar()
          }}
        />
      )}
      {editandoProjeto && (
        <FolhaDoProjeto
          projeto={projeto}
          estadoInicial={coluna}
          areas={areas}
          objetivos={objetivos}
          aoFechar={() => setEditandoProjeto(false)}
          aoSalvar={() => {
            setEditandoProjeto(false)
            aoMudar()
          }}
        />
      )}
    </>
  )
}

// ── Folhas e peças ──────────────────────────────────────────────────────────

function FolhaDoProjeto({
  projeto,
  nomeInicial,
  estadoInicial,
  areas,
  objetivos,
  aoFechar,
  aoSalvar,
}: {
  projeto: Projeto | null
  nomeInicial?: string
  estadoInicial: ColunaDeProjeto
  areas: Area[]
  objetivos: ObjetivoDoCiclo[]
  aoFechar: () => void
  aoSalvar: () => void
}) {
  const clientes = useConsulta<{ cliente: string }[]>(() =>
    supabase.from('projeto').select('cliente').not('cliente', 'is', null),
  )
  const [nome, setNome] = useState(projeto?.nome ?? nomeInicial ?? '')
  const [areaId, setAreaId] = useState<number | null>(projeto?.area_id ?? null)
  const [cliente, setCliente] = useState(projeto?.cliente ?? '')
  const [resultado, setResultado] = useState(projeto?.resultado ?? '')
  const [objetivoId, setObjetivoId] = useState<number | null>(projeto?.objetivo_id ?? null)
  const [estado, setEstado] = useState<ColunaDeProjeto>(estadoInicial)
  const [erro, setErro] = useState<string | null>(null)
  const contextoAtual = useContexto()
  const daArea = objetivos.filter((o) => o.area_id === areaId)
  // Cliente só faz sentido no profissional.
  const comCliente = areas.find((a) => a.id === areaId)?.contexto === 'profissional' || !!projeto?.cliente
  const nomesDeClientes = [...new Set((clientes.dados ?? []).map((c) => c.cliente))].sort()

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!nome.trim() || areaId === null) return setErro('Dê um nome e escolha a área.')
    const dados = {
      nome: nome.trim(),
      area_id: areaId,
      cliente: comCliente ? cliente.trim() || null : null,
      resultado: resultado.trim() || null,
      objetivo_id: objetivoId,
      estado: projeto?.estado === 'pausado' && estado === 'algum_dia' ? 'pausado' : estado,
    }
    const { error } = projeto
      ? await supabase.from('projeto').update(dados).eq('id', projeto.id)
      : await supabase.from('projeto').insert(dados)
    if (error) return setErro(textoDoErro(error, 'Não foi possível salvar o projeto.'))
    aoSalvar()
  }

  return (
    <Folha titulo={projeto ? 'Projeto' : 'Novo projeto'} aoFechar={aoFechar}>
      <form onSubmit={salvar}>
        <label>
          Nome
          <input value={nome} onChange={(e) => setNome(e.target.value)} autoFocus={!projeto} />
        </label>
        <div className="lado-a-lado">
          <label>
            Área
            <select
              value={areaId ?? ''}
              onChange={(e) => {
                setAreaId(e.target.value ? Number(e.target.value) : null)
                setObjetivoId(null)
              }}
            >
              <option value="">Escolha</option>
              {emGrupos(areas, (a) => a.contexto, contextoAtual).map((g) => (
                <optgroup key={g.contexto} label={g.nome}>
                  {g.itens.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nome}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          {comCliente && (
            <label>
              Cliente
              <input
                value={cliente}
                onChange={(e) => setCliente(e.target.value)}
                list="clientes-dos-projetos"
                placeholder="vazio = sem cliente"
              />
              <datalist id="clientes-dos-projetos">
                {nomesDeClientes.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </label>
          )}
        </div>
        <label>
          Acaba quando
          <input
            value={resultado}
            onChange={(e) => setResultado(e.target.value)}
            placeholder="Como você sabe que terminou"
          />
        </label>
        {daArea.length > 0 && (
          <label>
            Objetivo do ciclo que ele serve
            <select
              value={objetivoId ?? ''}
              onChange={(e) => setObjetivoId(e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">Nenhum</option>
              {daArea.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.titulo}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="segmentos" role="radiogroup" aria-label="Coluna do projeto">
          {COLUNAS_DE_PROJETO.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={estado === c.id}
              className={estado === c.id ? 'ativo' : undefined}
              onClick={() => setEstado(c.id)}
            >
              {c.nome}
            </button>
          ))}
        </div>
        <p className="ajuda">
          Projetos com cliente contam no limite daquele cliente; sem cliente, no limite dos pessoais.
        </p>
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        <div className="acoes">
          <button type="button" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" className="principal">
            Salvar
          </button>
        </div>
      </form>
    </Folha>
  )
}

function Captura({ rotulo, aoCriar }: { rotulo: string; aoCriar: (titulo: string) => Promise<boolean> }) {
  const [texto, setTexto] = useState('')
  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!texto.trim()) return
    if (await aoCriar(texto.trim())) setTexto('')
  }
  return (
    <form className="captura" onSubmit={enviar}>
      <input aria-label={rotulo} placeholder={rotulo} value={texto} onChange={(e) => setTexto(e.target.value)} />
      <button type="submit">Guardar</button>
    </form>
  )
}
