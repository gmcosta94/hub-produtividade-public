import { type CSSProperties, useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import type { Rota, Tela } from './lib/dados'
import { Login } from './telas/Login'
import { Hoje } from './telas/Hoje'
import { Habitos } from './telas/Habitos'
import { Tarefas } from './telas/Tarefas'
import { Notas } from './telas/Notas'
import { Areas } from './telas/Areas'
import { Plano } from './telas/Plano'
import { Assistente } from './telas/Assistente'
import { HistoricoDeFoco } from './telas/HistoricoDeFoco'
import { Sistema } from './telas/Sistema'
import { Folha } from './componentes/Folha'
import { Icone } from './componentes/Icones'
import { areasEmFoco, carregarVisualDasAreas, corDaArea, useVisualDasAreas } from './lib/areas'
import { Huginn, Marca } from './componentes/Marca'

type Grupo = 'dia' | 'reflexao' | 'sistema'
const TELAS: { id: Tela; nome: string; curto?: string; grupo: Grupo }[] = [
  { id: 'hoje', nome: 'Hoje', grupo: 'dia' },
  { id: 'habitos', nome: 'Hábitos', grupo: 'dia' },
  { id: 'tarefas', nome: 'Projetos e Tarefas', curto: 'Tarefas', grupo: 'dia' },
  { id: 'notas', nome: 'Notas', grupo: 'dia' },
  { id: 'areas', nome: 'Áreas', grupo: 'reflexao' },
  { id: 'plano', nome: 'Plano', grupo: 'reflexao' },
  { id: 'assistente', nome: 'Huginn', grupo: 'reflexao' },
  { id: 'sistema', nome: 'Sistema', grupo: 'sistema' },
]
// Huginn, o assistente, não fica nos grupos do menu: tem lugar próprio, embaixo.
const NOS_GRUPOS = TELAS.filter((t) => t.id !== 'assistente')
// No celular, quatro telas ficam na barra de baixo; as outras, em "Mais".
const NA_BARRA: Tela[] = ['hoje', 'habitos', 'tarefas', 'notas']
// O histórico de foco pertence a Hoje.
const telaDoMenu = (t: Tela): Tela => (t === 'foco' ? 'hoje' : t)
const grupoDa = (t: Tela): Grupo => TELAS.find((x) => x.id === telaDoMenu(t))?.grupo ?? 'dia'

// A tela aberta fica no endereço (#/areas/3, #/habitos?dia=2026-11-27): recarregar
// a página volta para ela, e o Voltar do navegador anda entre as telas. Como no hub financeiro.
const TODAS: Tela[] = ['hoje', 'habitos', 'tarefas', 'notas', 'areas', 'plano', 'assistente', 'sistema', 'foco']
function enderecoDa(r: Rota): string {
  const dia = r.dia ? `?dia=${r.dia}` : ''
  return `#/${r.tela}${r.id !== undefined ? `/${r.id}` : ''}${dia}`
}
function rotaDoEndereco(): Rota {
  const m = window.location.hash.match(/^#\/([a-z]+)(?:\/(\d+))?(?:\?dia=(\d{4}-\d{2}-\d{2}))?$/)
  if (!m || !TODAS.includes(m[1] as Tela)) return { tela: 'hoje' }
  return { tela: m[1] as Tela, id: m[2] ? Number(m[2]) : undefined, dia: m[3] }
}

export default function App() {
  // undefined = ainda verificando; null = sem login.
  const [sessao, setSessao] = useState<Session | null | undefined>(undefined)
  // O hub tem um usuário só. Conta que não está em membro não vê nada; o banco
  // é quem barra de fato, aqui é só para mostrar um aviso em vez de telas vazias.
  const [membro, setMembro] = useState<{ userId: string; ok: boolean } | null>(null)
  // Os módulos se chamam por aqui: uma área abre um projeto, um projeto abre uma nota.
  const [rota, setRota] = useState<Rota>(rotaDoEndereco)
  const [mais, setMais] = useState(false)
  const ir = useCallback((r: Rota) => {
    setRota(r)
    setMais(false)
    window.scrollTo(0, 0)
    const alvo = enderecoDa(r)
    if (window.location.hash !== alvo) window.history.pushState(null, '', alvo)
  }, [])
  useEffect(() => {
    const voltar = () => setRota(rotaDoEndereco())
    window.addEventListener('popstate', voltar)
    return () => window.removeEventListener('popstate', voltar)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSessao(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = sessao?.user.id
  // Ícone e cor das áreas: carregados ao entrar; as telas se redesenham quando chegam.
  useVisualDasAreas()
  useEffect(() => {
    if (userId) void carregarVisualDasAreas()
  }, [userId])
  useEffect(() => {
    if (!userId) return
    let cancelado = false
    supabase
      .from('membro')
      .select('user_id')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelado) setMembro({ userId, ok: data !== null })
      })
    return () => {
      cancelado = true
    }
  }, [userId])

  if (sessao === undefined) return null
  if (sessao === null) return <Login />
  if (membro?.userId !== sessao.user.id) return null

  if (!membro.ok) {
    return (
      <main>
        <p className="vazio">Esta conta não tem acesso ao Munin.</p>
        <footer className="rodape">
          <span>{sessao.user.email}</span>
          <button onClick={() => supabase.auth.signOut()}>Sair</button>
        </footer>
      </main>
    )
  }

  // A chave refaz a tela quando o item aberto muda.
  const chave = `${rota.tela}-${rota.id ?? ''}-${rota.dia ?? ''}`
  return (
    <div className="app">
      {/* Computador: menu lateral em grupos, com o ponto de cor de cada grupo. */}
      <nav className="navegacao" aria-label="Telas">
        <p className="marca">
          <Marca />
          <span>munin</span>
        </p>
        {(
          [
            ['Dia a dia', ['dia']],
            ['Reflexão', ['reflexao', 'sistema']],
          ] as const
        ).map(([titulo, grupos]) => (
          <div key={titulo} className="menu-grupo">
            <p>{titulo}</p>
            {NOS_GRUPOS.filter((t) => (grupos as readonly Grupo[]).includes(t.grupo)).map((t) => (
              <button
                key={t.id}
                type="button"
                aria-current={telaDoMenu(rota.tela) === t.id ? 'page' : undefined}
                className={`grupo-${t.grupo}${telaDoMenu(rota.tela) === t.id ? ' ativo' : ''}`}
                onClick={() => ir({ tela: t.id })}
              >
                <Icone nome={t.id} tamanho={18} />
                {t.nome}
              </button>
            ))}
          </div>
        ))}
        <button
          type="button"
          className={`botao-huginn${telaDoMenu(rota.tela) === 'assistente' ? ' ativo' : ''}`}
          aria-current={telaDoMenu(rota.tela) === 'assistente' ? 'page' : undefined}
          onClick={() => ir({ tela: 'assistente' })}
        >
          <Huginn tamanho={32} />
          <span>
            <strong>Huginn</strong>
            <small>o pensamento</small>
          </span>
        </button>
        <div className="conta">
          {areasEmFoco().length > 0 && (
            <>
              <p>Em foco no ciclo</p>
              <div className="foco-do-menu">
                {areasEmFoco().map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    className="chip-da-area"
                    style={{ '--cor-da-area': corDaArea(a.nome) } as CSSProperties}
                    onClick={() => ir({ tela: 'areas', id: a.id })}
                  >
                    <i />
                    {a.nome}
                  </button>
                ))}
              </div>
            </>
          )}
          <button className="sair" title={sessao.user.email} onClick={() => supabase.auth.signOut()}>
            Sair
          </button>
        </div>
      </nav>

      {/* Celular: quatro telas e "Mais" na barra de baixo. */}
      <nav className="abas" aria-label="Telas">
        {TELAS.filter((t) => NA_BARRA.includes(t.id)).map((t) => (
          <button
            key={t.id}
            type="button"
            aria-current={telaDoMenu(rota.tela) === t.id ? 'page' : undefined}
            className={telaDoMenu(rota.tela) === t.id ? 'ativo' : undefined}
            onClick={() => ir({ tela: t.id })}
          >
            <Icone nome={t.id} />
            {t.curto ?? t.nome}
          </button>
        ))}
        <button
          type="button"
          className={!NA_BARRA.includes(telaDoMenu(rota.tela)) ? 'ativo' : undefined}
          onClick={() => setMais(true)}
        >
          <Icone nome="mais" />
          Mais
        </button>
      </nav>
      {mais && (
        <Folha titulo="Mais" aoFechar={() => setMais(false)}>
          <div className="lista-mais">
            {TELAS.filter((t) => !NA_BARRA.includes(t.id)).map((t) => (
              <button
                key={t.id}
                type="button"
                className={`grupo-${t.grupo}${telaDoMenu(rota.tela) === t.id ? ' ativo' : ''}`}
                onClick={() => ir({ tela: t.id })}
              >
                {t.id === 'assistente' ? <Huginn tamanho={24} /> : <Icone nome={t.id} />}
                <span>{t.nome}</span>
                <span aria-hidden="true">›</span>
              </button>
            ))}
          </div>
        </Folha>
      )}

      <div className={`conteudo grupo-${grupoDa(rota.tela)}`}>
        {rota.tela === 'hoje' && <Hoje ir={ir} />}
        {rota.tela === 'habitos' && <Habitos key={chave} diaInicial={rota.dia} ir={ir} />}
        {rota.tela === 'tarefas' && <Tarefas key={chave} projetoId={rota.id} ir={ir} />}
        {rota.tela === 'notas' && <Notas key={chave} notaId={rota.id} ir={ir} />}
        {rota.tela === 'areas' && <Areas key={chave} areaId={rota.id} ir={ir} />}
        {rota.tela === 'plano' && <Plano ir={ir} />}
        {rota.tela === 'assistente' && <Assistente key={chave} conversaId={rota.id} ir={ir} />}
        {rota.tela === 'sistema' && <Sistema key={chave} textoId={rota.id} ir={ir} />}
        {rota.tela === 'foco' && <HistoricoDeFoco key={chave} areaId={rota.id} ir={ir} />}
        <footer className="rodape">
          <span>{sessao.user.email}</span>
          <button onClick={() => supabase.auth.signOut()}>Sair</button>
        </footer>
      </div>
    </div>
  )
}
