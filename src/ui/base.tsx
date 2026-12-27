import { ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'
import { curta, DIAS, DIAS3, inicioSemana, semanaDe, somar } from '@shared/datas'
import { useDia } from '../dados/ganchos'

type Tom = 'cheio' | 'claro' | 'linha' | 'texto' | 'branco'
const TONS: Record<Tom, string> = {
  cheio: 'bg-lilas text-white hover:bg-lilas-escuro', claro: 'bg-lilas-fundo text-lilas-escuro hover:bg-[#e2d9fa]',
  linha: 'border border-[#cfc9de] bg-white text-tinta hover:border-lilas', texto: 'text-lilas-escuro hover:bg-lilas-fundo', branco: 'bg-white text-lilas-escuro hover:bg-lilas-fundo',
}
export function Botao({ tom = 'cheio', pequeno, className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { tom?: Tom; pequeno?: boolean }) {
  return <button type="button" {...p} className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-colors disabled:opacity-45 ${pequeno ? 'h-10 px-4 text-sm' : 'h-12 px-6'} ${TONS[tom]} ${className}`} />
}
export function Icone({ rotulo, className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { rotulo: string }) {
  return <button type="button" aria-label={rotulo} title={rotulo} {...p} className={`grid size-11 shrink-0 place-items-center rounded-full text-suave transition-colors hover:bg-lilas-fundo hover:text-lilas-escuro disabled:opacity-35 ${className}`} />
}
export function Cartao({ titulo, apoio, lado, children, className = '' }: { titulo?: string; apoio?: ReactNode; lado?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`cartao min-w-0 sm:p-6 ${className}`}>
      {(titulo || lado) && <header className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0"><h2 className="text-lg font-bold">{titulo}</h2>{apoio && <p className="mt-0.5 text-sm text-suave">{apoio}</p>}</div>{lado}
      </header>}
      {children}
    </section>
  )
}
export function Selecao({ rotulo, className = '', children, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { rotulo: string }) {
  return (
    <label className={`block ${className}`}><span className="mb-1.5 block text-sm font-semibold">{rotulo}</span>
      <span className="relative block"><select {...p} className="campo appearance-none pr-10 font-medium text-ellipsis">{children}</select><ChevronDown size={18} className="pointer-events-none absolute top-3.5 right-3.5 text-suave" /></span>
    </label>
  )
}
export function Campo({ rotulo, ajuda, children }: { rotulo: string; ajuda?: ReactNode; children: ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-sm font-semibold">{rotulo}</span>{children}{ajuda && <span className="mt-1 block text-xs text-suave">{ajuda}</span>}</label>
}
/** Número com vírgula ou ponto; só confirma valores válidos e não briga com a digitação. */
export function Numero({ valor, mudar, min = 0, max = 9999, casas = 1, className = '', vazio = '0', ...p }: {
  valor: number | null; mudar: (n: number) => void; min?: number; max?: number; casas?: number; className?: string; vazio?: string; 'aria-label'?: string; id?: string; autoFocus?: boolean; onEnter?: () => void
}) {
  const mostra = (v: number | null) => (v ? String(Math.round(v * 100) / 100).replace('.', ',') : '')
  const [t, setT] = useState<string | null>(null)
  const { onEnter, ...resto } = p
  return <input {...resto} inputMode={casas ? 'decimal' : 'numeric'} autoComplete="off" placeholder={vazio} value={t ?? mostra(valor)} className={className}
    onFocus={e => { const el = e.target; setT(mostra(valor)); setTimeout(() => el.select()) }} onBlur={() => setT(null)}
    onKeyDown={e => { if (e.key === 'Enter') { e.currentTarget.blur(); onEnter?.() } }}
    onChange={e => {
      const s = e.target.value.replace(/[^\d.,]/g, '')
      setT(s)
      const n = s === '' ? 0 : Number(s.replace(',', '.'))
      if (Number.isFinite(n)) { const f = 10 ** casas; mudar(Math.min(max, Math.max(min, Math.round(n * f) / f))) }
    }} />
}
export function Pilulas<T extends string>({ opcoes, valor, mudar, rotulo, className = '' }: { opcoes: { id: T; nome: string }[]; valor: T; mudar: (v: T) => void; rotulo: string; className?: string }) {
  return (
    <div role="group" aria-label={rotulo} className={`inline-flex max-w-full overflow-x-auto rounded-full bg-lilas-fundo p-1 sem-rolagem ${className}`}>
      {opcoes.map(o => <button key={o.id} type="button" aria-pressed={o.id === valor} onClick={() => mudar(o.id)} className={`h-9 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors ${o.id === valor ? 'bg-lilas text-white' : 'text-lilas-escuro hover:bg-white/60'}`}>{o.nome}</button>)}
    </div>
  )
}
/** Folha: sobe de baixo no celular, janela central no computador. */
export function Folha({ titulo, fechar, children, rodape, larga }: { titulo: string; fechar: () => void; children: ReactNode; rodape?: ReactNode; larga?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])
  return (
    <dialog ref={ref} aria-label={titulo} onCancel={e => { e.preventDefault(); fechar() }} onMouseDown={e => { if (e.target === ref.current) fechar() }}
      className={`m-0 mt-auto flex max-h-[92dvh] w-full max-w-none flex-col overflow-hidden rounded-t-[1.75rem] bg-fundo p-0 text-tinta sm:m-auto sm:max-h-[86dvh] sm:rounded-[1.75rem] ${larga ? 'h-[92dvh] sm:h-[44rem] sm:max-w-2xl' : 'sm:max-w-lg'}`}>
      <header className="flex items-center justify-between gap-2 py-3 pr-3 pl-5 sm:pl-6"><h2 className="text-lg font-bold">{titulo}</h2><Icone rotulo="Fechar" onClick={fechar}><X size={20} /></Icone></header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 sm:px-6">{children}</div>
      {rodape && <footer className="border-t border-linha bg-white px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">{rodape}</footer>}
    </dialog>
  )
}
export function Anel({ pct, tamanho = 160, espessura = 13, cor = 'var(--color-lilas)', trilho = 'var(--color-lilas-fundo)', children, rotulo }: { pct: number; tamanho?: number; espessura?: number; cor?: string; trilho?: string; children: ReactNode; rotulo: string }) {
  const r = (tamanho - espessura) / 2, c = 2 * Math.PI * r, v = Math.min(100, Math.max(0, pct))
  return (
    <div role="img" aria-label={rotulo} className="relative grid shrink-0 place-items-center" style={{ width: tamanho, height: tamanho }}>
      <svg width={tamanho} height={tamanho} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={tamanho / 2} cy={tamanho / 2} r={r} fill="none" stroke={trilho} strokeWidth={espessura} />
        {v > 0 && <circle cx={tamanho / 2} cy={tamanho / 2} r={r} fill="none" stroke={cor} strokeWidth={espessura} strokeLinecap="round" strokeDasharray={`${c * v / 100} ${c}`} className="transition-[stroke-dasharray] duration-700" />}
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  )
}
/** Barra com a meta marcada; o trecho listrado depois da marca é o excesso. */
export function Medidor({ valor, meta, cor = 'var(--color-lilas)', limite = 1.05, altura = 8, rotulo }: { valor: number; meta: number; cor?: string; limite?: number; altura?: number; rotulo: string }) {
  const max = Math.max(meta * 1.25, valor), acima = meta > 0 && valor > meta * limite, dentro = acima ? meta : valor
  return (
    <div role="img" aria-label={rotulo} className="relative rounded-full" style={{ height: altura, background: `color-mix(in srgb, ${cor} 16%, white)` }}>
      <div className={`h-full transition-[width] duration-500 ${acima ? 'rounded-l-full' : 'rounded-full'}`} style={{ width: `${max ? dentro / max * 100 : 0}%`, background: cor }} />
      {acima && <div title="Acima da meta" className="absolute inset-y-0 rounded-r-full" style={{ left: `calc(${meta / max * 100}% + 2px)`, width: `calc(${(valor - meta) / max * 100}% - 2px)`, background: 'repeating-linear-gradient(115deg, var(--color-alerta) 0 4px, var(--color-alerta-barra) 4px 8px)' }} />}
      {meta > 0 && <span className="absolute -top-1 w-0.5 rounded bg-tinta" style={{ left: `${meta / max * 100}%`, height: altura + 8 }} />}
    </div>
  )
}
export function NavegaSemana({ claro }: { claro?: boolean }) {
  const { dia, hoje, mudar } = useDia(), s = inicioSemana(dia), atual = s === inicioSemana(hoje)
  const cor = claro ? '!text-white hover:!bg-white/15' : ''
  const ir = (n: number) => { const d = somar(dia, n); mudar(inicioSemana(d) === inicioSemana(hoje) ? hoje : d) }
  return (
    <div className="-ml-3 flex items-center gap-1">
      <Icone rotulo="Semana anterior" className={cor} onClick={() => ir(-7)}><ChevronLeft size={20} /></Icone>
      <button type="button" onClick={() => mudar(hoje)} title="Voltar para hoje" className={`rounded-full px-1 text-sm font-semibold whitespace-nowrap ${claro ? 'text-white' : 'text-tinta'}`}>{atual ? 'Esta semana' : `${curta(s)} a ${curta(somar(s, 6))}`}</button>
      <Icone rotulo="Próxima semana" className={cor} onClick={() => ir(7)}><ChevronRight size={20} /></Icone>
    </div>
  )
}
export function FaixaDias({ claro, marca, escolhido, escolher }: { claro?: boolean; marca?: (d: string) => ReactNode; escolhido?: string; escolher?: (d: string) => void }) {
  const { dia, hoje, mudar } = useDia(), sel = escolhido ?? dia
  return (
    <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
      {semanaDe(dia).map((d, i) => {
        const on = d === sel
        return (
          <button key={d} type="button" aria-pressed={on} aria-label={`${DIAS[i]}, ${curta(d)}${d === hoje ? ', hoje' : ''}`} onClick={() => (escolher ?? mudar)(d)}
            className={`flex min-w-0 flex-col items-center rounded-2xl pt-2 pb-1.5 transition-colors ${claro ? (on ? 'bg-white text-lilas-escuro' : 'bg-white/14 text-white hover:bg-white/25') : on ? 'bg-lilas text-white' : 'bg-white text-tinta ring-1 ring-linha hover:ring-lilas-claro'}`}>
            <span className={`text-xs ${on ? '' : claro ? '' : 'text-suave'}`}>{DIAS3[i]}</span>
            <span className={`text-lg leading-tight font-bold ${d === hoje ? 'underline decoration-2 underline-offset-4' : ''}`}>{Number(d.slice(8))}</span>
            <span className="mt-1 grid h-5 place-items-center text-xs font-semibold">{marca?.(d)}</span>
          </button>
        )
      })}
    </div>
  )
}
export function Tabela({ colunas, linhas }: { colunas: string[]; linhas: (string | number)[][] }) {
  return (
    <details className="mt-3 text-sm"><summary className="w-fit cursor-pointer rounded font-semibold text-lilas-escuro">Ver em tabela</summary>
      <div className="mt-2 overflow-x-auto"><table className="w-full text-left"><thead><tr>{colunas.map(c => <th key={c} className="border-b border-linha py-1.5 pr-3 font-semibold">{c}</th>)}</tr></thead>
        <tbody>{linhas.map((l, i) => <tr key={i}>{l.map((c, j) => <td key={j} className="border-b border-linha py-1.5 pr-3">{c}</td>)}</tr>)}</tbody></table></div>
    </details>
  )
}
export function Carregando({ erro, tentar }: { erro?: Error | null; tentar?: () => void }) {
  if (erro) return <div className="cartao py-12 text-center"><p className="font-semibold">Não foi possível carregar esta tela.</p><p className="mt-1 mb-4 text-suave">{erro.message}</p><Botao onClick={tentar}>Tentar de novo</Botao></div>
  return <div aria-busy="true" aria-label="Carregando" className="grid gap-4">{[180, 120, 220].map(h => <div key={h} className="animate-pulse rounded-3xl bg-lilas-fundo" style={{ height: h }} />)}</div>
}
