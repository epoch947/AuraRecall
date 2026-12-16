import type { ReactNode } from 'react'
import { Sparkles } from 'lucide-react'

export function Eyebrow({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <p className={`font-mono text-[10px] uppercase tracking-[0.3em] text-charcoal/45 ${className}`}>
      {children}
    </p>
  )
}

export function Card({
  children,
  className = '',
  tone = 'paper',
}: {
  children: ReactNode
  className?: string
  tone?: 'paper' | 'ink'
}) {
  const tones = {
    paper: 'border-charcoal/[0.08] bg-linen/50 backdrop-blur-md',
    ink: 'border-charcoal bg-charcoal text-oatmeal',
  }
  return (
    <section className={`rounded-2xl border p-5 sm:p-6 ${tones[tone]} ${className}`}>
      {children}
    </section>
  )
}

export function PlusPill({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-charcoal px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.2em] text-oatmeal ${className}`}
    >
      <Sparkles size={9} strokeWidth={1.75} aria-hidden="true" />
      Aura+
    </span>
  )
}

export function Meter({
  used,
  limit,
  label,
}: {
  used: number
  limit: number | null
  label: string
}) {
  const share = limit === null ? 0.12 : limit === 0 ? 1 : Math.min(1, used / limit)
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-serif text-sm text-charcoal/75">{label}</span>
        <span className="font-mono text-[10px] tracking-wider text-charcoal/45">
          {limit === null ? 'unlimited' : limit === 0 ? 'Aura+' : `${used} / ${limit}`}
        </span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-charcoal/[0.07]">
        <div
          className={`h-full rounded-full ${limit === 0 ? 'bg-charcoal/15' : 'bg-sage'}`}
          style={{ width: `${share * 100}%` }}
        />
      </div>
    </div>
  )
}

export function Button({
  children,
  onClick,
  variant = 'solid',
  disabled,
  type = 'button',
  className = '',
}: {
  children: ReactNode
  onClick?: () => void
  variant?: 'solid' | 'ghost' | 'line'
  disabled?: boolean
  type?: 'button' | 'submit'
  className?: string
}) {
  const variants = {
    solid: 'bg-charcoal text-oatmeal hover:bg-charcoal/85',
    line: 'border border-charcoal/25 text-charcoal hover:border-charcoal/60',
    ghost: 'text-charcoal/55 hover:text-charcoal',
  }
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-5 font-mono text-[10px] uppercase tracking-[0.22em] transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage/70 disabled:pointer-events-none disabled:opacity-40 ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  )
}
