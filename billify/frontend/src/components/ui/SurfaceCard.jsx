import clsx from 'clsx'

export default function SurfaceCard({
  title,
  description,
  action = null,
  className = '',
  bodyClassName = '',
  children,
}) {
  return (
    <section className={clsx('billify-surface-muted p-5 lg:p-6', className)}>
      {(title || description || action) && (
        <div className="mb-4 flex flex-col gap-3 border-b border-primary-500/10 pb-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            {title ? <h2 className="billify-display text-[1.15rem] font-bold text-dark-DEFAULT">{title}</h2> : null}
            {description ? <p className="mt-1 text-[14px] leading-6 text-dark-light">{description}</p> : null}
          </div>
          {action ? <div className="flex items-center gap-2">{action}</div> : null}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  )
}
