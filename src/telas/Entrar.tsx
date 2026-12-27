import { useState, type FormEvent } from 'react'
import { agir } from '../dados/api'
import { Botao, Campo } from '../ui/base'
import { ArteInicio, Logo } from '../ui/ilustracoes'

export default function Entrar({ novo, entrou }: { novo: boolean; entrou: () => void }) {
  const [senha, setSenha] = useState(''), [de2, setDe2] = useState(''), [erro, setErro] = useState(''), [indo, setIndo] = useState(false)
  async function enviar(e: FormEvent) {
    e.preventDefault(); setErro('')
    if (novo && senha !== de2) return setErro('As duas senhas estão diferentes.')
    setIndo(true)
    try { await agir('POST', novo ? '/acesso/criar' : '/acesso/entrar', { senha }); entrou() } catch (x) { setErro((x as Error).message) } finally { setIndo(false) }
  }
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col justify-between bg-linear-to-br from-lilas-escuro via-lilas to-[#a88aef] p-8 text-white lg:p-14">
        <div className="flex items-center gap-3"><Logo /><span className="text-xl font-extrabold">TrackHealth</span></div>
        <ArteInicio className="mx-auto my-6 w-60 lg:w-96" />
        <p className="max-w-sm text-2xl leading-snug font-bold lg:text-3xl">Seu treino, sua comida e seus 180 dias de 2027 no mesmo lugar.</p>
      </div>
      <form onSubmit={enviar} className="mx-auto flex w-full max-w-md flex-col justify-center gap-4 p-8">
        <h1 className="text-2xl font-extrabold">{novo ? 'Crie sua senha' : 'Entre no TrackHealth'}</h1>
        {novo && <p className="-mt-2 text-suave">Ela protege seus dados neste aplicativo. Guarde em um lugar seguro.</p>}
        <input type="text" name="username" autoComplete="username" value="TrackHealth" readOnly hidden />
        <Campo rotulo="Senha" ajuda={novo ? 'Pelo menos 6 caracteres.' : undefined}><input className="campo" type="password" required minLength={novo ? 6 : 1} autoComplete={novo ? 'new-password' : 'current-password'} value={senha} onChange={e => setSenha(e.target.value)} /></Campo>
        {novo && <Campo rotulo="Repita a senha"><input className="campo" type="password" required autoComplete="new-password" value={de2} onChange={e => setDe2(e.target.value)} /></Campo>}
        {erro && <p role="alert" className="rounded-xl bg-alerta-fundo px-4 py-3 text-sm font-medium text-alerta">{erro}</p>}
        <Botao type="submit" disabled={indo}>{novo ? 'Criar senha' : 'Entrar'}</Botao>
      </form>
    </main>
  )
}
