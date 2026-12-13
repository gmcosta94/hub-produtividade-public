import { CONTEXTOS, mudarContexto, useContexto } from '../lib/contexto'
import { Icone } from './Icones'

// Troca o quadro entre profissional e pessoal. Um contexto por vez, cada um
// com os seus limites; a escolha vale para o quadro da sprint e o de projetos.
export function SwitchDeContexto() {
  const contexto = useContexto()
  return (
    <div className="segmentos switch-de-contexto" role="radiogroup" aria-label="Contexto do quadro">
      {CONTEXTOS.map((c) => (
        <button
          key={c.id}
          type="button"
          role="radio"
          aria-checked={contexto === c.id}
          className={contexto === c.id ? 'ativo' : undefined}
          onClick={() => mudarContexto(c.id)}
        >
          <Icone nome={c.id === 'profissional' ? 'trabalho' : 'casa'} tamanho={16} />
          {c.nome}
        </button>
      ))}
    </div>
  )
}
