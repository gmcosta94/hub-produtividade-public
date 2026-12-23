import { useEffect, type CSSProperties, type ReactNode } from 'react'

// Painel que sobe do rodapé, sobre a tela. Fecha com Esc, com o ✕ ou tocando fora.
// selo fica antes do título (o ícone da área, por exemplo); lado, entre o
// título e o ✕; cor tinge os controles da folha (botões, seleções, foco).
export function Folha({
  titulo,
  subtitulo,
  selo,
  lado,
  cor,
  aoFechar,
  children,
}: {
  titulo: string
  subtitulo?: string
  selo?: ReactNode
  lado?: ReactNode
  cor?: string
  aoFechar: () => void
  children: ReactNode
}) {
  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if (e.key === 'Escape') aoFechar()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [aoFechar])

  return (
    <div className="fundo-folha" onClick={aoFechar}>
      <div
        className={cor ? 'folha com-cor' : 'folha'}
        style={cor ? ({ '--cor-da-folha': cor } as CSSProperties) : undefined}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          {selo}
          <div className="titulo-da-folha">
            <h2>{titulo}</h2>
            {subtitulo && <p>{subtitulo}</p>}
          </div>
          {lado && <div className="lado-da-folha">{lado}</div>}
          <button type="button" aria-label="Fechar" onClick={aoFechar}>
            ✕
          </button>
        </header>
        {children}
      </div>
    </div>
  )
}
