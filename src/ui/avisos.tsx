import { AlertTriangle, Check } from 'lucide-react'
import { useSyncExternalStore } from 'react'

interface Aviso { id: number; texto: string; erro?: boolean; acao?: { nome: string; fazer: () => void } }
let lista: Aviso[] = [], n = 0
const ouvintes = new Set<() => void>()
const por = (l: Aviso[]) => { lista = l; ouvintes.forEach(f => f()) }
const tirar = (id: number) => por(lista.filter(x => x.id !== id))
export function avisar(texto: string, o: Pick<Aviso, 'erro' | 'acao'> = {}) {
  const id = ++n
  por([...lista.slice(-1), { id, texto, ...o }])
  setTimeout(() => tirar(id), o.acao || o.erro ? 6000 : 2600)
}
export function Avisos() {
  const l = useSyncExternalStore(f => { ouvintes.add(f); return () => ouvintes.delete(f) }, () => lista)
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-28 z-50 flex flex-col items-center gap-2 px-4 lg:bottom-8">
      {l.map(a => (
        <div key={a.id} className="pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl bg-tinta px-4 py-3 text-sm font-medium text-white shadow-lg">
          {a.erro ? <AlertTriangle size={18} className="shrink-0 text-alerta-barra" /> : <Check size={18} className="shrink-0 text-lilas-claro" />}
          <span>{a.texto}</span>
          {a.acao && <button className="-my-1 rounded-lg px-2 py-1 font-bold text-lilas-claro" onClick={() => { a.acao!.fazer(); tirar(a.id) }}>{a.acao.nome}</button>}
        </div>
      ))}
    </div>
  )
}
