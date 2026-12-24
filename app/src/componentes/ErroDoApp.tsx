import { Component, type ReactNode } from 'react'

declare global {
  interface Window {
    appAbriu?: boolean
    recuperarApp?: () => boolean
  }
}

// Em vez de tela branca, um erro de desenho mostra o que houve e um jeito de sair.
export class ErroDoApp extends Component<{ children: ReactNode }, { erro: Error | null }> {
  state = { erro: null as Error | null }

  static getDerivedStateFromError(erro: Error) {
    return { erro }
  }

  render() {
    const { erro } = this.state
    if (!erro) return this.props.children
    return (
      <main className="erro-do-app">
        <h1>Algo deu errado ao abrir esta tela</h1>
        <p>Recarregar costuma resolver. Se voltar, mande esta mensagem:</p>
        <pre>{erro.message}</pre>
        <div className="acoes">
          <button
            type="button"
            className="botao principal"
            onClick={() => {
              sessionStorage.removeItem('hub.recuperou')
              if (!window.recuperarApp?.()) location.reload()
            }}
          >
            Recarregar
          </button>
          <button
            type="button"
            className="botao"
            onClick={() => {
              location.hash = '#/hoje'
              this.setState({ erro: null })
            }}
          >
            Ir para Hoje
          </button>
        </div>
      </main>
    )
  }
}
