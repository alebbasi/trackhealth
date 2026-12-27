import { Settings } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

export function Topo({ titulo, apoio, Arte, children }: { titulo: string; apoio: ReactNode; Arte?: (p: { className?: string }) => ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-5">
      <div className="flex items-start justify-between gap-3 lg:hidden"><h1 className="pt-1 text-3xl font-extrabold">{titulo}</h1><Link to="/ajustes" aria-label="Ajustes" className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-suave hover:bg-lilas-fundo"><Settings size={21} /></Link></div>
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0"><h1 className="hidden text-4xl font-extrabold lg:block">{titulo}</h1><p className="mt-1.5 max-w-xl text-suave max-sm:text-[0.9375rem]">{apoio}</p><div className="max-sm:hidden">{children}</div></div>
        {Arte && <Arte className="h-20 shrink-0 sm:h-28" />}
      </div>
      {children && <div className="sm:hidden">{children}</div>}
    </header>
  )
}
