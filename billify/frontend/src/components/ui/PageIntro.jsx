import clsx from 'clsx'
import { Sparkles } from 'lucide-react'

export default function PageIntro({
  eyebrow = 'Centro de trabajo',
  title,
  description,
  actions = null,
  aside = null,
  className = '',
}) {
  return (
    <section className={clsx('billify-surface', className)}>
      <div className="absolute inset-x-0 top-0 h-1 bg-primary-500" />
      <div className={clsx('grid gap-5 p-4 lg:p-5', aside && 'xl:grid-cols-[1.04fr_0.96fr] xl:items-start')}>
        <div>
          <div className="billify-section-label">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{eyebrow}</span>
          </div>
          <h1 className="billify-display mt-3.5 max-w-4xl text-[1.75rem] font-bold tracking-tight text-dark-DEFAULT sm:text-[2.1rem]">
            {title}
          </h1>
          {description && (
            <p className="mt-2.5 max-w-3xl text-[12px] leading-5 text-dark-light sm:text-[13px]">
              {description}
            </p>
          )}
          {actions && <div className="mt-4 flex flex-wrap gap-3">{actions}</div>}
        </div>

        {aside ? <div className="space-y-4">{aside}</div> : null}
      </div>
    </section>
  )
}
