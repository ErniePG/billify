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
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary-500 via-accent-light to-primary-500" />
      <div className={clsx('grid gap-7 p-6 lg:p-7', aside && 'xl:grid-cols-[1.08fr_0.92fr] xl:items-start')}>
        <div>
          <div className="billify-section-label">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{eyebrow}</span>
          </div>
          <h1 className="billify-display mt-4 max-w-4xl text-[2.35rem] font-bold tracking-tight text-dark-DEFAULT sm:text-[2.9rem]">
            {title}
          </h1>
          {description && (
            <p className="mt-3.5 max-w-3xl text-[14px] leading-7 text-dark-light sm:text-[15px]">
              {description}
            </p>
          )}
          {actions && <div className="mt-6 flex flex-wrap gap-3">{actions}</div>}
        </div>

        {aside ? <div className="space-y-4">{aside}</div> : null}
      </div>
    </section>
  )
}
