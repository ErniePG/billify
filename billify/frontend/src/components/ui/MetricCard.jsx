import clsx from 'clsx'

const toneClasses = {
  primary: 'bg-primary-500 text-[#202020]',
  dark: 'bg-[#202020] text-white',
  success: 'bg-emerald-500 text-white',
  warning: 'bg-amber-400 text-[#202020]',
  danger: 'bg-red-500 text-white',
  info: 'bg-sky-500 text-white',
}

export default function MetricCard({
  icon: Icon,
  label,
  value,
  helper,
  tone = 'primary',
  className = '',
}) {
  return (
    <article className={clsx('billify-kpi-card', className)}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[14px] font-semibold text-dark-light">{label}</p>
          <p className="mt-2.5 text-[1.85rem] font-black tracking-tight text-dark-DEFAULT">{value}</p>
          {helper ? <p className="mt-2 text-[14px] leading-6 text-dark-light">{helper}</p> : null}
        </div>
        {Icon ? (
          <div
            className={clsx(
              'rounded-2xl border border-white/35 p-2.5 shadow-[0_18px_28px_-16px_rgba(0,0,0,0.45)]',
              toneClasses[tone] || toneClasses.primary
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
        ) : null}
      </div>
    </article>
  )
}
