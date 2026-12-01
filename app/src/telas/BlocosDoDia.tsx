import { useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { hoje, inicioDaSemana, somarDias } from '../lib/datas'
import { duracao, hora } from '../lib/formato'
import { textoDoErro, useConsulta, type Area } from '../lib/dados'
import { corDaArea } from '../lib/areas'
import { nomeDaPrioridade, porPrioridade, type Prioridade } from '../lib/prioridade'
import { ChipDePrioridade } from '../componentes/Prioridade'
import { Folha } from '../componentes/Folha'

type Bloco = {
  id: number
  inicio: string
  fim: string
  duracao_min: number
  titulo: string
  tarefa_id: number | null
  tarefa: string | null
  tarefa_estado: string | null
  tarefa_prioridade: Prioridade | null
  area_id: number | null
  area: string | null
}
type BlocoSalvo = { inicio: string; fim: string; titulo: string }
type PlanoDoDia = { plano_em: string | null; plano_inicial: BlocoSalvo[] | null; replanejado_em: string | null }
type Candidata = {
  id: number
  titulo: string
  dia: string | null
  em_andamento: boolean
  em_revisao: boolean
  prioridade: Prioridade | null
  projeto: string | null
  area: string | null
}
type Rascunho = {
  id?: number
  inicio: string
  fim: string
  titulo: string
  tarefa_id: number | null
  area_id: number | null
}

const DURACOES = [30, 60, 90, 120, 180]
const INTERVALO_MINIMO = 15

const hhmm = (t: string) => t.slice(0, 5)
const emMinutos = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
const deMinutos = (m: number) => {
  const limitado = Math.max(0, Math.min(m, 23 * 60 + 59))
  return `${String(Math.floor(limitado / 60)).padStart(2, '0')}:${String(limitado % 60).padStart(2, '0')}`
}
const minutosAgora = () => {
  const d = new Date()
  return d.getHours() * 60 + d.getMinutes()
}

// Time-blocking: cada hora do dia ganha um trabalho. O plano pode mudar quantas
// vezes for preciso; a primeira versão fica guardada quando o plano é dado
// como pronto, para comparar no fim do dia.
export function BlocosDoDia({
  areas,
  versao = 0,
  aoMudarTarefa,
}: {
  areas: Area[]
  versao?: number
  aoMudarTarefa?: () => void
}) {
  const [qual, setQual] = useState<'hoje' | 'amanha'>('hoje')
  const data = qual === 'hoje' ? hoje() : somarDias(hoje(), 1)
  const blocos = useConsulta<Bloco[]>(
    () =>
      supabase
        .from('v_bloco')
        .select(
          'id, inicio, fim, duracao_min, titulo, tarefa_id, tarefa, tarefa_estado, tarefa_prioridade, area_id, area',
        )
        .eq('data', data)
        .order('inicio')
        .order('id'),
    [data, versao],
  )
  const plano = useConsulta<PlanoDoDia | null>(
    () => supabase.from('dia').select('plano_em, plano_inicial, replanejado_em').eq('data', data).maybeSingle(),
    [data],
  )
  const candidatas = useConsulta<Candidata[]>(
    () =>
      supabase
        .from('v_tarefa')
        .select('id, titulo, dia, em_andamento, em_revisao, prioridade, projeto, area')
        .eq('estado', 'aberta')
        .eq('semana', inicioDaSemana(data))
        .order('criado_em'),
    [data, versao],
  )
  // Quantos blocos a semana base tem para este dia da semana (no ciclo do dia).
  const daBase = useConsulta<{ id: number }[]>(
    () =>
      supabase
        .from('semana_base_bloco')
        .select('id, ciclo!inner(id)')
        .eq('dia', new Date(`${data}T12:00:00`).getDay())
        .lte('ciclo.inicio', data)
        .gte('ciclo.fim', data)
        .is('ciclo.encerrado_em', null),
    [data],
  )
  const [editando, setEditando] = useState<Rascunho | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [agora, setAgora] = useState(minutosAgora)

  // A marcação de "agora" anda sozinha.
  useEffect(() => {
    const t = window.setInterval(() => setAgora(minutosAgora()), 60_000)
    return () => window.clearInterval(t)
  }, [])

  const lista = blocos.dados ?? []
  const ehHoje = data === hoje()
  const pd = plano.dados

  function recarregar() {
    blocos.recarregar()
    plano.recarregar()
  }

  function novo(inicio?: string, fim?: string) {
    const ultimo = lista[lista.length - 1]
    const comeco =
      inicio ?? (ultimo ? hhmm(ultimo.fim) : ehHoje ? deMinutos(Math.ceil((agora + 1) / 15) * 15) : '08:00')
    setEditando({
      inicio: comeco,
      fim: fim ?? deMinutos(emMinutos(comeco) + 60),
      titulo: '',
      tarefa_id: null,
      area_id: null,
    })
  }

  async function daSemanaBase() {
    const { error } = await supabase.rpc('blocos_da_semana_base', { p_data: data })
    setErro(error ? textoDoErro(error, 'Não foi possível trazer a semana base.') : null)
    recarregar()
  }

  async function planoPronto() {
    const { error } = await supabase.rpc('fechar_plano_do_dia', { p_data: data })
    setErro(error ? textoDoErro(error, 'Não foi possível guardar o plano.') : null)
    plano.recarregar()
  }

  async function marcarTarefa(b: Bloco) {
    if (!b.tarefa_id) return
    const feita = b.tarefa_estado === 'feita'
    const { error } = await supabase
      .from('tarefa')
      .update({ estado: feita ? 'aberta' : 'feita' })
      .eq('id', b.tarefa_id)
    setErro(error ? textoDoErro(error, 'Não foi possível mudar a tarefa.') : null)
    blocos.recarregar()
    aoMudarTarefa?.()
  }

  // A linha do tempo: blocos e, entre eles, o tempo livre (a partir de 15 min).
  type Linha =
    { tipo: 'bloco'; b: Bloco; sobrepoe: boolean } | { tipo: 'livre'; inicio: string; fim: string; minutos: number }
  const linhas: Linha[] = []
  lista.forEach((b, i) => {
    const anterior = lista[i - 1]
    if (anterior) {
      const folga = emMinutos(b.inicio) - emMinutos(anterior.fim)
      if (folga >= INTERVALO_MINIMO)
        linhas.push({ tipo: 'livre', inicio: hhmm(anterior.fim), fim: hhmm(b.inicio), minutos: folga })
    }
    const fimMaisTarde = Math.max(...lista.slice(0, i).map((x) => emMinutos(x.fim)), -1)
    linhas.push({ tipo: 'bloco', b, sobrepoe: emMinutos(b.inicio) < fimMaisTarde })
  })
  const totalPlanejado = lista.reduce((s, b) => s + b.duracao_min, 0)

  const estado = (inicio: string, fim: string) => {
    if (!ehHoje) return ''
    if (agora >= emMinutos(fim)) return ' passado'
    if (agora >= emMinutos(inicio)) return ' agora'
    return ''
  }

  return (
    <section className="bloco blocos-do-dia">
      <div className="cabeca-dos-blocos">
        <h2 className="titulo-bloco">Blocos do dia</h2>
        <div className="segmentos pequenos" role="tablist" aria-label="Qual dia">
          {(['hoje', 'amanha'] as const).map((q) => (
            <button
              key={q}
              type="button"
              role="tab"
              aria-selected={qual === q}
              className={qual === q ? 'ativo' : undefined}
              onClick={() => {
                setQual(q)
                setErro(null)
              }}
            >
              {q === 'hoje' ? 'Hoje' : 'Amanhã'}
            </button>
          ))}
        </div>
      </div>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      {blocos.carregou && lista.length === 0 && (
        <div className="blocos-vazios">
          <p className="ajuda">
            {qual === 'hoje' ? 'Hoje' : 'Amanhã'} ainda não tem blocos. Dê a cada parte do dia um trabalho: o que não
            couber num bloco fica para outro dia.
          </p>
          <div className="botoes">
            {(daBase.dados ?? []).length > 0 && (
              <button type="button" className="botao" onClick={daSemanaBase}>
                Começar pela semana base ({(daBase.dados ?? []).length}{' '}
                {(daBase.dados ?? []).length === 1 ? 'bloco' : 'blocos'})
              </button>
            )}
            <button type="button" className="botao" onClick={() => novo()}>
              + Primeiro bloco
            </button>
          </div>
        </div>
      )}

      {lista.length > 0 && (
        <ol className="linha-do-tempo">
          {linhas.map((l) =>
            l.tipo === 'livre' ? (
              <li key={`livre-${l.inicio}`} className={`intervalo-livre${estado(l.inicio, l.fim)}`}>
                <button
                  type="button"
                  onClick={() => novo(l.inicio, l.fim)}
                  aria-label={`Livre das ${l.inicio} às ${l.fim}: criar bloco`}
                >
                  <span className="horario">{l.inicio}</span>
                  <span>livre · {duracao(l.minutos)}</span>
                  <span className="mais" aria-hidden="true">
                    +
                  </span>
                </button>
              </li>
            ) : (
              <li
                key={l.b.id}
                className={`bloco-de-tempo${estado(l.b.inicio, l.b.fim)}`}
                style={
                  {
                    '--cor-do-bloco': l.b.area ? corDaArea(l.b.area) : 'var(--linha-forte, var(--suave))',
                  } as CSSProperties
                }
              >
                <span className="horario">
                  {hhmm(l.b.inicio)}
                  <small>{hhmm(l.b.fim)}</small>
                </span>
                <button
                  type="button"
                  className="corpo-do-bloco"
                  aria-label={`Editar o bloco ${l.b.titulo}, das ${hhmm(l.b.inicio)} às ${hhmm(l.b.fim)}`}
                  onClick={() =>
                    setEditando({
                      id: l.b.id,
                      inicio: hhmm(l.b.inicio),
                      fim: hhmm(l.b.fim),
                      titulo: l.b.tarefa && l.b.titulo === l.b.tarefa ? '' : l.b.titulo,
                      tarefa_id: l.b.tarefa_id,
                      area_id: l.b.area_id,
                    })
                  }
                >
                  <span className={`nome-do-bloco${l.b.tarefa_estado === 'feita' ? ' riscado' : ''}`}>
                    {l.b.tarefa_id && l.b.tarefa_estado !== 'feita' && (
                      <ChipDePrioridade prioridade={l.b.tarefa_prioridade} />
                    )}
                    {l.b.titulo}
                  </span>
                  <small>
                    {l.b.area && <i className="ponto-da-area" style={{ background: corDaArea(l.b.area) }} />}
                    {[
                      duracao(l.b.duracao_min),
                      l.b.tarefa && l.b.tarefa !== l.b.titulo && `tarefa: ${l.b.tarefa}`,
                      !l.b.tarefa && l.b.area,
                      l.sobrepoe && 'sobrepõe o bloco anterior',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                </button>
                {l.b.tarefa_id && (
                  <button
                    type="button"
                    className={l.b.tarefa_estado === 'feita' ? 'marcar-tarefa feita' : 'marcar-tarefa'}
                    aria-label={
                      l.b.tarefa_estado === 'feita' ? `Reabrir ${l.b.tarefa}` : `Concluir a tarefa ${l.b.tarefa}`
                    }
                    onClick={() => marcarTarefa(l.b)}
                  >
                    {l.b.tarefa_estado === 'feita' && <Visto />}
                  </button>
                )}
              </li>
            ),
          )}
        </ol>
      )}

      {lista.length > 0 && (
        <div className="pe-dos-blocos">
          <button type="button" className="botao pequeno" onClick={() => novo()}>
            + Bloco
          </button>
          <p className="ajuda">
            {duracao(totalPlanejado)} em blocos
            {pd?.plano_em &&
              ` · plano pronto às ${hora(pd.plano_em)}${pd.replanejado_em ? `, replanejado às ${hora(pd.replanejado_em)}` : ''}`}
          </p>
          {!pd?.plano_em && (
            <button type="button" className="botao pequeno principal" onClick={planoPronto}>
              Plano pronto
            </button>
          )}
        </div>
      )}
      {lista.length > 0 && !pd?.plano_em && (
        <p className="ajuda pequena dica-do-plano">
          Plano pronto guarda esta versão para comparar no fim do dia. Depois, os blocos continuam podendo mudar.
        </p>
      )}

      {pd?.replanejado_em && pd.plano_inicial && (
        <details className="plano-original">
          <summary>Ver o plano original ({hora(pd.plano_em!)})</summary>
          <ol>
            {pd.plano_inicial.map((b, i) => (
              <li key={i}>
                <span className="horario">
                  {b.inicio}–{b.fim}
                </span>
                {b.titulo}
              </li>
            ))}
          </ol>
        </details>
      )}

      {editando && (
        <FolhaDoBloco
          key={editando.id ?? `novo-${editando.inicio}`}
          data={data}
          rascunho={editando}
          candidatas={candidatas.dados ?? []}
          areas={areas}
          aoFechar={() => setEditando(null)}
          aoSalvar={() => {
            setEditando(null)
            recarregar()
          }}
        />
      )}
    </section>
  )
}

function FolhaDoBloco({
  data,
  rascunho,
  candidatas,
  areas,
  aoFechar,
  aoSalvar,
}: {
  data: string
  rascunho: Rascunho
  candidatas: Candidata[]
  areas: Area[]
  aoFechar: () => void
  aoSalvar: () => void
}) {
  const [inicio, setInicio] = useState(rascunho.inicio)
  const [fim, setFim] = useState(rascunho.fim)
  const [titulo, setTitulo] = useState(rascunho.titulo)
  const [tarefaId, setTarefaId] = useState<number | null>(rascunho.tarefa_id)
  const [areaId, setAreaId] = useState<number | null>(rascunho.area_id)
  const [erro, setErro] = useState<string | null>(null)
  const minutos = emMinutos(fim) - emMinutos(inicio)

  // As tarefas da semana, em grupos: as do dia primeiro, depois as que estão
  // andando, as em revisão e as que esperam na semana. Dentro, por prioridade.
  const grupos: { nome: string; itens: Candidata[] }[] = [
    { nome: 'Espaços do dia', itens: candidatas.filter((t) => t.dia === data) },
    { nome: 'Fazendo', itens: candidatas.filter((t) => t.dia !== data && t.em_andamento) },
    { nome: 'A fazer na semana', itens: candidatas.filter((t) => t.dia !== data && !t.em_andamento && !t.em_revisao) },
    { nome: 'Em revisão', itens: candidatas.filter((t) => t.dia !== data && t.em_revisao) },
  ]
    .map((g) => ({ ...g, itens: [...g.itens].sort(porPrioridade) }))
    .filter((g) => g.itens.length > 0)
  const tarefa = candidatas.find((t) => t.id === tarefaId)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (minutos <= 0) return setErro('O bloco precisa terminar depois de começar.')
    const dados = { data, inicio, fim, titulo: titulo.trim(), tarefa_id: tarefaId, area_id: tarefaId ? null : areaId }
    const { error } = rascunho.id
      ? await supabase.from('bloco').update(dados).eq('id', rascunho.id)
      : await supabase.from('bloco').insert(dados)
    if (error) return setErro(textoDoErro(error, 'Não foi possível salvar o bloco.'))
    aoSalvar()
  }

  async function excluir() {
    if (!rascunho.id) return
    const { error } = await supabase.from('bloco').delete().eq('id', rascunho.id)
    if (error) return setErro('Não foi possível excluir o bloco.')
    aoSalvar()
  }

  return (
    <Folha
      titulo={rascunho.id ? 'Bloco' : 'Novo bloco'}
      subtitulo={data === hoje() ? 'Hoje' : 'Amanhã'}
      aoFechar={aoFechar}
    >
      <form onSubmit={salvar}>
        <div className="horario-do-bloco">
          <label>
            Começa
            <input type="time" step={300} value={inicio} required onChange={(e) => setInicio(e.target.value)} />
          </label>
          <label>
            Termina
            <input type="time" step={300} value={fim} required onChange={(e) => setFim(e.target.value)} />
          </label>
        </div>
        <div className="duracoes" role="group" aria-label="Duração">
          {DURACOES.map((d) => (
            <button
              key={d}
              type="button"
              className={minutos === d ? 'chip-botao ativo' : 'chip-botao'}
              onClick={() => setFim(deMinutos(emMinutos(inicio) + d))}
            >
              {duracao(d)}
            </button>
          ))}
        </div>
        <label>
          Tarefa (opcional)
          <select value={tarefaId ?? ''} onChange={(e) => setTarefaId(e.target.value ? Number(e.target.value) : null)}>
            <option value="">Sem tarefa</option>
            {grupos.map((g) => (
              <optgroup key={g.nome} label={g.nome}>
                {g.itens.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.prioridade ? `${nomeDaPrioridade(t.prioridade)} · ` : ''}
                    {t.titulo}
                    {t.projeto ? ` (${t.projeto})` : ''}
                  </option>
                ))}
              </optgroup>
            ))}
            {tarefaId !== null && !tarefa && <option value={tarefaId}>A tarefa ligada (fora desta semana)</option>}
          </select>
        </label>
        <label>
          Nome do bloco
          <input
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder={tarefa ? tarefa.titulo : 'Ex.: Trabalho focado, e-mails, almoço'}
            autoFocus={!rascunho.id}
          />
        </label>
        {tarefaId === null && (
          <label>
            Área
            <select value={areaId ?? ''} onChange={(e) => setAreaId(e.target.value ? Number(e.target.value) : null)}>
              <option value="">Sem área</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nome}
                </option>
              ))}
            </select>
          </label>
        )}
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        <div className="acoes">
          {rascunho.id && (
            <button type="button" className="excluir" onClick={excluir}>
              Excluir
            </button>
          )}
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

function Visto() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12.5l4.5 4.5L19 7" />
    </svg>
  )
}
