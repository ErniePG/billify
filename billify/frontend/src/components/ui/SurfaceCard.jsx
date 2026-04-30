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
    <section className={clsx('billify-surface-muted p-4 lg:p-[1.125rem]', className)}>
      {(title || description || action) && (
        <div className="mb-3.5 flex flex-col gap-3 border-b border-primary-500/10 pb-3.5 lg:flex-row lg:items-start lg:justify-between">
          <div>
            {title ? <h2 className="billify-display text-[1rem] font-bold text-dark-DEFAULT">{title}</h2> : null}
            {description ? <p className="mt-1 text-[12px] leading-5 text-dark-light">{description}</p> : null}
          </div>
          {action ? <div className="flex items-center gap-2">{action}</div> : null}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  )
}
