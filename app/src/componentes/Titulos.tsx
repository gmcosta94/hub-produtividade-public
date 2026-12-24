import { useId, useState, type ReactNode } from 'react'
import type { Ir, Tela } from '../lib/dados'
import { VIZINHAS } from '../lib/fluxo'
import { Icone, type NomeDoIcone } from './Icones'

// O título da tela: o ícone dela num selo e, abaixo, as telas vizinhas.
// "lado" fica à direita (data, rituais, botões).
export function TituloDaTela({
  tela,
  ir,
  antes,
  lado,
  icone,
  selo,
  children,
}: {
  tela: Tela
  icone?: NomeDoIcone
  selo?: ReactNode
  ir?: Ir
  antes?: ReactNode
  lado?: ReactNode
  children: ReactNode
}) {
  return (
    <header className="cabeca-da-tela">
      {selo ?? (
        <span className="selo-da-tela" aria-hidden="true">
          <Icone nome={icone ?? tela} tamanho={22} />
        </span>
      )}
      <div className="nome-da-tela">
        {antes}
        <h1 className="titulo-tela">{children}</h1>
        {ir && <Vizinhas tela={tela} ir={ir} />}
      </div>
      {lado && <div className="lado-da-tela">{lado}</div>}
    </header>
  )
}

function Vizinhas({ tela, ir }: { tela: Tela; ir: Ir }) {
  return (
    <nav className="vizinhas" aria-label="Liga com">
      <Icone nome="liga" tamanho={14} />
      {VIZINHAS[tela].map((v) => (
        <button
          key={v.nome}
          type="button"
          title={v.como}
          aria-label={`${v.nome}: ${v.como}`}
          onClick={() => ir({ tela: v.tela })}
        >
          {v.nome}
        </button>
      ))}
    </nav>
  )
}

// O título de uma seção: ícone, nome e, à direita, a ação que pertence a ela.
// "ajuda" vira um ⓘ ao lado do nome: o texto de instrução não fica solto na tela.
export function TituloDoBloco({
  icone,
  acao,
  ajuda,
  children,
}: {
  icone: NomeDoIcone
  acao?: ReactNode
  ajuda?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="cabeca-do-bloco">
      <h2 className="titulo-bloco com-icone">
        <Icone nome={icone} tamanho={18} />
        <span>{children}</span>
        {ajuda && <Dica>{ajuda}</Dica>}
      </h2>
      {acao && <div className="acao-do-bloco">{acao}</div>}
    </div>
  )
}

// O ⓘ: mostra a explicação num balão ao tocar, e esconde ao tocar fora.
export function Dica({ children, rotulo = 'Como funciona' }: { children: ReactNode; rotulo?: string }) {
  const [aberta, setAberta] = useState(false)
  const id = useId()
  return (
    <span className="dica">
      <button
        type="button"
        className="botao-da-dica"
        aria-label={rotulo}
        aria-expanded={aberta}
        aria-controls={id}
        onClick={() => setAberta((a) => !a)}
        onBlur={() => setAberta(false)}
      >
        <Icone nome="info" tamanho={16} />
      </button>
      {aberta && (
        <span id={id} role="note" className="balao-da-dica">
          {children}
        </span>
      )}
    </span>
  )
}
