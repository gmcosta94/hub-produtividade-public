import { useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Estrategias } from '../componentes/Estrategias'
import { lerNumero, numero } from '../lib/formato'
import { useConsulta, type Ir } from '../lib/dados'
import {
  CAIXA,
  ELOS,
  LIMITES,
  PILARES,
  POSICAO,
  SETAS,
  TAMANHO_DO_MAPA,
  type IdDoElo,
  type IdDoPilar,
} from '../lib/fluxo'
import { TituloDaTela, TituloDoBloco } from '../componentes/Titulos'

type Parametro = { chave: string; valor: number; unidade: string | null; descricao: string | null }
type Tecnica = { id: number; titulo: string; pilar: IdDoPilar | null }

// O Sistema em duas partes. A Constituição diz o que precisa estar acontecendo
// (os pilares e os limites); o Arsenal guarda as técnicas de como fazer, e
// muda sem emenda. No meio, o mapa de como as peças do hub se ligam.
export function Sistema({ textoId, ir }: { textoId?: number; ir: Ir }) {
  const area = useConsulta<{ id: number } | null>(() =>
    supabase.from('area').select('id').eq('tipo', 'sistema').maybeSingle(),
  )
  const parametros = useConsulta<Parametro[]>(() =>
    supabase.from('parametro').select('chave, valor, unidade, descricao').order('chave'),
  )
  const tecnicas = useConsulta<Tecnica[]>(() =>
    supabase
      .from('estrategia')
      .select('id, titulo, pilar, area:area_id!inner (tipo)')
      .eq('area.tipo', 'sistema')
      .eq('tipo', 'tecnica')
      .eq('ativa', true)
      .order('ordem'),
  )
  const [elo, setElo] = useState<IdDoElo | null>(null)
  const [abrir, setAbrir] = useState<number | undefined>(textoId)
  const arsenal = useRef<HTMLElement>(null)
  const lista = parametros.dados ?? []

  function abrirTecnica(id: number) {
    setAbrir(id)
    requestAnimationFrame(() => arsenal.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  return (
    <main>
      <TituloDaTela tela="sistema" ir={ir}>
        Sistema
      </TituloDaTela>
      <p className="ajuda">
        A Constituição diz o que precisa estar acontecendo: se os pilares estão de pé, você está no caminho certo. O
        Arsenal guarda as técnicas de como fazer cada um.
      </p>

      <div className="colunas larga-estreita">
        <div className="coluna">
          <section className="bloco primeiro constituicao">
            <TituloDoBloco icone="sistema">Constituição</TituloDoBloco>
            {area.dados && (
              <Estrategias areaId={area.dados.id} constituicao tipos={['pilar']} abertosDeInicio="todos" />
            )}
          </section>

          <section className="bloco">
            <TituloDoBloco icone="mapa">Como as peças se ligam</TituloDoBloco>
            <MapaDoHub selecionado={elo} aoSelecionar={(id) => setElo(id === elo ? null : id)} />
            <p className="legenda-do-mapa">
              <span>
                <i className="traco unica" /> passa pela pergunta da Única Coisa
              </span>
              <span>
                <i className="traco revisao" /> revisão
              </span>
              <span>
                <i className="traco liga" /> ligação
              </span>
              <span>
                <i className="caixinha pratica" /> prática ligada às peças
              </span>
            </p>
            {elo ? (
              <ExplicacaoDoElo
                id={elo}
                parametros={lista}
                tecnicas={tecnicas.dados ?? []}
                aoSelecionar={setElo}
                aoAbrirTecnica={abrirTecnica}
                aoMudarParametro={parametros.recarregar}
                ir={ir}
              />
            ) : (
              <p className="ajuda centro">
                Toque numa peça para ver o que ela faz, a que pilar serve e com quem se liga.
              </p>
            )}
          </section>

          <section className="bloco" ref={arsenal}>
            <TituloDoBloco icone="arsenal">Arsenal de técnicas</TituloDoBloco>
            <p className="ajuda">
              Como cumprir cada pilar. Muda a qualquer hora, sem emenda; o histórico de cada texto fica guardado.
            </p>
            {area.dados && (
              <Estrategias
                key={abrir ?? 'nenhum'}
                areaId={area.dados.id}
                constituicao
                tipos={['tecnica']}
                porPilar
                abertosDeInicio="nenhum"
                abrirId={abrir}
              />
            )}
          </section>
        </div>

        <section className="bloco coluna fixa">
          <TituloDoBloco icone="limites">Limites</TituloDoBloco>
          {LIMITES.map((g) => {
            const doGrupo = g.chaves
              .map((c) => lista.find((p) => p.chave === c))
              .filter((p): p is Parametro => Boolean(p))
            return (
              <div key={g.titulo} className="grupo-de-limites">
                <h3>{g.titulo}</h3>
                <p className="ajuda pequena">{g.ajuda}</p>
                <ul className="lista">
                  {doGrupo.map((p) => (
                    <LinhaDoParametro
                      key={`${p.chave}-${p.valor}`}
                      prefixo="limite"
                      parametro={p}
                      aoMudar={parametros.recarregar}
                    />
                  ))}
                </ul>
              </div>
            )
          })}
        </section>
      </div>
    </main>
  )
}

function MapaDoHub({
  selecionado,
  aoSelecionar,
}: {
  selecionado: IdDoElo | null
  aoSelecionar: (id: IdDoElo) => void
}) {
  const ligados = new Set<IdDoElo>(selecionado ? ELOS[selecionado].ligacoes.map((l) => l.com) : [])
  const tocaASeta = (de: IdDoElo, para: IdDoElo) => selecionado === de || selecionado === para
  const { largura, altura } = TAMANHO_DO_MAPA

  return (
    <svg
      className="mapa-do-hub"
      viewBox={`0 0 ${largura} ${altura}`}
      role="group"
      aria-label="Mapa do hub: as escalas do plano à esquerda e as peças à direita"
    >
      <defs>
        <marker
          id="ponta"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M2 1L8 5L2 9" fill="none" stroke="context-stroke" strokeWidth="1.5" strokeLinecap="round" />
        </marker>
      </defs>
      {SETAS.map((s, i) => (
        <path
          key={i}
          d={s.d}
          className={`seta ${s.tipo}${tocaASeta(s.de, s.para) ? ' acesa' : ''}${selecionado && !tocaASeta(s.de, s.para) ? ' apagada' : ''}`}
          markerEnd="url(#ponta)"
          markerStart={s.dupla ? 'url(#ponta)' : undefined}
        />
      ))}
      {(Object.keys(POSICAO) as IdDoElo[]).map((id) => {
        const { x, y } = POSICAO[id]
        const estado = id === selecionado ? ' selecionado' : ligados.has(id) ? ' ligado' : ''
        return (
          <g
            key={id}
            className={`elo${ELOS[id].pratica ? ' pratica' : ''}${estado}`}
            role="button"
            tabIndex={0}
            aria-pressed={id === selecionado}
            aria-label={ELOS[id].titulo}
            onClick={() => aoSelecionar(id)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && aoSelecionar(id)}
          >
            <rect x={x} y={y} width={CAIXA.largura} height={CAIXA.altura} rx={12} />
            <text x={x + CAIXA.largura / 2} y={y + CAIXA.altura / 2} textAnchor="middle" dominantBaseline="central">
              {ELOS[id].nome}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function ExplicacaoDoElo({
  id,
  parametros,
  tecnicas,
  aoSelecionar,
  aoAbrirTecnica,
  aoMudarParametro,
  ir,
}: {
  id: IdDoElo
  parametros: Parametro[]
  tecnicas: Tecnica[]
  aoSelecionar: (id: IdDoElo) => void
  aoAbrirTecnica: (id: number) => void
  aoMudarParametro: () => void
  ir: Ir
}) {
  const elo = ELOS[id]
  const pilar = PILARES.find((p) => p.id === elo.pilar)!
  const meusParametros = elo.parametros
    .map((chave) => parametros.find((p) => p.chave === chave))
    .filter((p): p is Parametro => Boolean(p))
  const minhasTecnicas = tecnicas.filter((t) => t.pilar === elo.pilar)

  return (
    <div className="cartao explicacao-do-elo" aria-live="polite">
      <h3 className="nome-do-elo">{elo.titulo}</h3>
      <p>{elo.faz}</p>
      <p className="pilar-do-elo">
        Pilar: <strong>{pilar.nome}</strong> <small>({pilar.autor})</small>
      </p>

      <h4>Liga com</h4>
      <ul className="ligacoes">
        {elo.ligacoes.map((l) => (
          <li key={l.com}>
            <button type="button" className="chip-botao" onClick={() => aoSelecionar(l.com)}>
              {ELOS[l.com].nome}
            </button>
            <span>{l.como}</span>
          </li>
        ))}
      </ul>

      {meusParametros.length > 0 && (
        <>
          <h4>Limites</h4>
          <ul className="lista">
            {meusParametros.map((p) => (
              <LinhaDoParametro key={`${p.chave}-${p.valor}`} prefixo="elo" parametro={p} aoMudar={aoMudarParametro} />
            ))}
          </ul>
        </>
      )}

      {minhasTecnicas.length > 0 && (
        <>
          <h4>Técnicas</h4>
          <p className="textos-do-elo">
            {minhasTecnicas.map((t) => (
              <button key={t.id} type="button" className="link" onClick={() => aoAbrirTecnica(t.id)}>
                {t.titulo}
              </button>
            ))}
          </p>
        </>
      )}

      {elo.tela && (
        <p>
          <button type="button" className="link" onClick={() => ir({ tela: elo.tela! })}>
            Abrir a tela
          </button>
        </p>
      )}
    </div>
  )
}

function LinhaDoParametro({
  parametro,
  prefixo,
  aoMudar,
}: {
  parametro: Parametro
  prefixo: string
  aoMudar: () => void
}) {
  const [texto, setTexto] = useState(numero.format(parametro.valor))
  const [erro, setErro] = useState(false)

  async function salvar() {
    const valor = lerNumero(texto)
    if (valor === null) return setErro(true)
    if (valor === Number(parametro.valor)) return setErro(false)
    const { error } = await supabase.from('parametro').update({ valor }).eq('chave', parametro.chave)
    setErro(Boolean(error))
    aoMudar()
  }

  return (
    <li>
      <label className="item" htmlFor={`${prefixo}-${parametro.chave}`}>
        <span>{parametro.descricao ?? parametro.chave}</span>
        {parametro.unidade && <small>{parametro.unidade}</small>}
      </label>
      <input
        id={`${prefixo}-${parametro.chave}`}
        className={erro ? 'campo curto invalido' : 'campo curto'}
        inputMode="decimal"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={salvar}
      />
    </li>
  )
}
