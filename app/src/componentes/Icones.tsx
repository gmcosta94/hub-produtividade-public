import type { ReactNode } from 'react'
import type { Tela } from '../lib/dados'

// Ícones de traço, desenhados para 24 px. Herdam a cor do texto. Os das
// telas aparecem no menu e no título; os outros, nos títulos das seções.
export type NomeDoIcone =
  | Tela
  | 'mais'
  | 'alvo'
  | 'relogio'
  | 'entrada'
  | 'sprint'
  | 'visao'
  | 'quadro'
  | 'limites'
  | 'arsenal'
  | 'mapa'
  | 'projetos'
  | 'revisao'
  | 'grafico'
  | 'objetivo'
  | 'texto'
  | 'liga'
  | 'trabalho'
  | 'casa'

const CAMINHOS: Partial<Record<NomeDoIcone, ReactNode>> = {
  hoje: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </>
  ),
  habitos: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12.5l2.8 2.8L16.5 9.5" />
    </>
  ),
  tarefas: (
    <>
      <path d="M9 6.5h11M9 12h11M9 17.5h11" />
      <circle cx="4.5" cy="6.5" r="1" />
      <circle cx="4.5" cy="12" r="1" />
      <circle cx="4.5" cy="17.5" r="1" />
    </>
  ),
  notas: (
    <>
      <path d="M6 3h9l4 4v14H6z" />
      <path d="M14.5 3v4.5H19M9 12h7M9 16h5" />
    </>
  ),
  areas: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="2" />
      <rect x="13" y="4" width="7" height="7" rx="2" />
      <rect x="4" y="13" width="7" height="7" rx="2" />
      <rect x="13" y="13" width="7" height="7" rx="2" />
    </>
  ),
  plano: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M9 3v4M15 3v4" />
    </>
  ),
  assistente: <path d="M5 5h14v10H10l-5 4z" />,
  sistema: (
    <>
      <path d="M5 4h10a4 4 0 014 4v12H9a4 4 0 01-4-4z" />
      <path d="M9 9h6M9 13h4" />
    </>
  ),
  foco: (
    <>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 9.5v4l2.5 1.5M9.5 2.5h5M12 2.5v3.5" />
    </>
  ),
  alvo: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="0.8" />
    </>
  ),
  relogio: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  entrada: (
    <>
      <path d="M4 13.5L6.5 5.5h11l2.5 8V19H4z" />
      <path d="M4 13.5h4.5l1 2h5l1-2H20" />
    </>
  ),
  sprint: (
    <>
      <path d="M19.5 12a7.5 7.5 0 01-13 5.1M4.5 12a7.5 7.5 0 0113-5.1" />
      <path d="M17.5 3.5v3.6h-3.6M6.5 20.5v-3.6h3.6" />
    </>
  ),
  visao: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M15.5 8.5l-2 5-5 2 2-5z" />
    </>
  ),
  quadro: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <path d="M9.3 4.5v15M14.7 4.5v15" />
    </>
  ),
  limites: (
    <>
      <path d="M4 17a8 8 0 1116 0" />
      <path d="M12 17l3.5-4.5" />
    </>
  ),
  arsenal: (
    <>
      <path d="M14.5 4.2a4.5 4.5 0 00-5.6 5.9L3.8 15.2a1.8 1.8 0 002.6 2.6l5.1-5.1a4.5 4.5 0 005.9-5.6l-2.6 2.6-2.4-.6-.6-2.4z" />
    </>
  ),
  mapa: (
    <>
      <circle cx="6" cy="6.5" r="2.3" />
      <circle cx="18" cy="6.5" r="2.3" />
      <circle cx="12" cy="17.5" r="2.3" />
      <path d="M8.3 6.5h7.4M7.2 8.5l3.6 7M16.8 8.5l-3.6 7" />
    </>
  ),
  projetos: <path d="M3.5 7.5a2 2 0 012-2h3.8l2 2h7.2a2 2 0 012 2v8a2 2 0 01-2 2h-13a2 2 0 01-2-2z" />,
  revisao: (
    <>
      <path d="M4.5 12a7.5 7.5 0 102.2-5.3" />
      <path d="M4.5 3.8v3.4h3.4M12 8v4l2.7 1.7" />
    </>
  ),
  grafico: <path d="M5 19.5V11M10 19.5V5.5M15 19.5V13M20 19.5v-4" />,
  objetivo: <path d="M6 20.5V4M6 4.5h11l-2.2 4 2.2 4H6" />,
  texto: (
    <>
      <path d="M6 3.5h12v17H6z" />
      <path d="M9 8h6M9 12h6M9 16h3.5" />
    </>
  ),
  liga: (
    <>
      <path d="M10 14a3.5 3.5 0 005 0l3.5-3.5a3.5 3.5 0 00-5-5L12.5 6.5" />
      <path d="M14 10a3.5 3.5 0 00-5 0L5.5 13.5a3.5 3.5 0 005 5l1-1" />
    </>
  ),
  trabalho: (
    <>
      <rect x="3.5" y="7.5" width="17" height="12" rx="2" />
      <path d="M9 7.5V6a1.5 1.5 0 011.5-1.5h3A1.5 1.5 0 0115 6v1.5M3.5 12.5h17" />
    </>
  ),
  casa: (
    <>
      <path d="M4 11l8-6.5 8 6.5" />
      <path d="M6 9.5V19.5h12V9.5M10 19.5v-5h4v5" />
    </>
  ),
  mais: (
    <>
      <circle cx="5.5" cy="12" r="1.2" />
      <circle cx="12" cy="12" r="1.2" />
      <circle cx="18.5" cy="12" r="1.2" />
    </>
  ),
}

export function Icone({ nome, tamanho = 24 }: { nome: NomeDoIcone; tamanho?: number }) {
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {CAMINHOS[nome]}
    </svg>
  )
}
