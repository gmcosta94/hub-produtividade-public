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
  | 'livro'
  | 'coracao'
  | 'moeda'
  | 'pessoas'
  | 'estrela'
  | 'cruz'
  | 'info'
  | 'penseira'
  | 'corvo'
  | 'folha'
  | 'halter'
  | 'musica'
  | 'aviao'
  | 'jogo'
  | 'chama'
  | 'check'
  | 'check-duplo'
  | 'x'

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
  livro: (
    <>
      <path d="M4 5.5A1.5 1.5 0 015.5 4H11v15.5H5.5A1.5 1.5 0 014 18z" />
      <path d="M20 5.5A1.5 1.5 0 0018.5 4H13v15.5h5.5a1.5 1.5 0 001.5-1.5z" />
    </>
  ),
  coracao: <path d="M12 19.5s-7.5-4.6-7.5-9.8A4.2 4.2 0 0112 7.3a4.2 4.2 0 017.5 2.4c0 5.2-7.5 9.8-7.5 9.8z" />,
  moeda: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M14.5 9.3c-.4-.8-1.4-1.3-2.5-1.3-1.5 0-2.5.8-2.5 1.9 0 2.6 5 1.4 5 4.1 0 1.1-1.1 2-2.5 2-1.2 0-2.2-.5-2.6-1.4M12 6.8v1.2M12 16v1.2" />
    </>
  ),
  pessoas: (
    <>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3.5 19c.4-3 2.7-5 5.5-5s5.1 2 5.5 5" />
      <circle cx="16.5" cy="9.5" r="2.3" />
      <path d="M16 14.1c2.3 0 4.1 1.6 4.5 4" />
    </>
  ),
  estrela: <path d="M12 4l2.3 4.9 5.2.6-3.9 3.6 1.1 5.2L12 15.7l-4.7 2.6 1.1-5.2-3.9-3.6 5.2-.6z" />,
  penseira: (
    <>
      <path d="M3 13h18c0 4-4 7-9 7s-9-3-9-7z" />
      <path d="M12 10.5c-2 0-2.4-2.6-.4-3.2 1.6-.5 2.6 1.4 1.1 2" />
      <path d="M12 4h.01" />
    </>
  ),
  corvo: (
    <>
      <path d="M20 19c0-6.5-3.2-12-8.2-12-2.4 0-4 1.4-4.8 3L3 12l4.4 1.1C8.4 16.2 12 18.6 20 20" />
      <path d="M11.5 10h.01" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  cruz: <path d="M12 3.5v17M7 8.5h10" />,
  folha: (
    <>
      <path d="M5 19c0-8 5-13 14-14-.3 9-5.5 14-13 14z" />
      <path d="M5 19c3-4 6-6.5 9.5-8.5" />
    </>
  ),
  halter: <path d="M3.5 9.5v5M6.5 7.5v9M17.5 7.5v9M20.5 9.5v5M6.5 12h11" />,
  musica: (
    <>
      <path d="M9 17.5V6l10-2v11.5" />
      <circle cx="6.8" cy="17.5" r="2.2" />
      <circle cx="16.8" cy="15.5" r="2.2" />
    </>
  ),
  aviao: (
    <path d="M10.5 13.5L4 11l1.3-1.3 7.2.8 4-4a1.8 1.8 0 012.5 2.5l-4 4 .8 7.2-1.3 1.3-2.5-6.5-3 3v2.5L7.7 22l-1-3.2L3.5 17.8l1.5-1.3h2.5z" />
  ),
  jogo: (
    <>
      <path d="M7.5 8h9a4 4 0 014 4.3l-.4 3.5a2.3 2.3 0 01-4 1.2L14.5 15h-5L7.9 17a2.3 2.3 0 01-4-1.2l-.4-3.5A4 4 0 017.5 8z" />
      <path d="M8 10.5v3M6.5 12h3M15.5 11.5h.01M17.5 13h.01" />
    </>
  ),
  chama: (
    <path d="M12 20.5c-3.3 0-6-2.4-6-5.8 0-3.6 3-5.3 3.5-9.2 2 1.3 3 3 3 4.8 1-.6 1.7-1.6 2-2.8 2 1.8 3.5 4.3 3.5 7.2 0 3.4-2.7 5.8-6 5.8z" />
  ),
  check: <path d="M5.5 12.5l4 4 9-9.5" />,
  'check-duplo': <path d="M2.5 12.5l4 4 8.5-9M10.5 15.5l1 1 9.5-9.5" />,
  x: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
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
