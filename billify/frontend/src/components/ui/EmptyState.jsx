import clsx from 'clsx'
import { ArrowRight } from 'lucide-react'

export default function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
  className = '',
}) {
  return (
    <div className={clsx('billify-empty-state', className)}>
      {Icon ? (
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-[22px] bg-primary-50 text-primary-700 shadow-[inset_0_0_0_1px_rgba(255,209,0,0.2)]">
          <Icon className="h-8 w-8" />
        </div>
      ) : null}
      <h3 className="billify-display text-[1.6rem] font-bold text-dark-DEFAULT">{title}</h3>
      {description ? <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-dark-light">{description}</p> : null}
      {(actionLabel || secondaryLabel) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {actionLabel ? (
            <button
              onClick={onAction}
              className="inline-flex items-center gap-2 rounded-2xl bg-primary-500 px-5 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600"
            >
              <span>{actionLabel}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : null}
          {secondaryLabel ? (
            <button
              onClick={onSecondaryAction}
              className="rounded-2xl border border-secondary-300 px-5 py-3 font-semibold text-dark-light transition hover:border-primary-500 hover:text-dark-DEFAULT"
            >
              {secondaryLabel}
            </button>
          ) : null}
        </div>
      )}
    </div>
  )
}
