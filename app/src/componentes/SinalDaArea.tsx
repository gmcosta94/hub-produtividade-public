import { corDaArea, iconeDaArea } from '../lib/areas'
import { Icone } from './Icones'

// O ícone da área na cor dela; sem ícone, o ponto colorido de sempre.
export function SinalDaArea({ nome, tamanho = 14 }: { nome: string | null | undefined; tamanho?: number }) {
  const icone = iconeDaArea(nome)
  if (!icone) return <i className="ponto-da-area" style={{ background: corDaArea(nome) }} />
  return (
    <span className="sinal-da-area" style={{ color: corDaArea(nome) }} aria-hidden="true">
      <Icone nome={icone} tamanho={tamanho} />
    </span>
  )
}

// Um selo redondo com o ícone da área, para títulos (folhas, página da área).
export function SeloDaArea({ nome, tamanho = 36 }: { nome: string | null | undefined; tamanho?: number }) {
  const icone = iconeDaArea(nome)
  const cor = corDaArea(nome)
  return (
    <span
      className="selo-da-area"
      style={{ color: cor, width: tamanho, height: tamanho, background: `color-mix(in srgb, ${cor} 14%, transparent)` }}
      aria-hidden="true"
    >
      {icone ? (
        <Icone nome={icone} tamanho={Math.round(tamanho * 0.55)} />
      ) : (
        <i className="ponto-da-area" style={{ background: cor }} />
      )}
    </span>
  )
}
