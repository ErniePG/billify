import { HelpCircle } from 'lucide-react'

export function FieldHelpIcon({ help }) {
  if (!help) return null

  return (
    <span
      aria-label={help}
      className="group/help relative inline-flex shrink-0 items-center"
      tabIndex={0}
    >
      <HelpCircle className="h-4 w-4 rounded-full text-primary-600 transition hover:text-primary-700" />
      <span className="pointer-events-none absolute left-1/2 top-full z-[80] mt-2 hidden w-64 max-w-[min(16rem,calc(100vw-2rem))] -translate-x-1/2 whitespace-normal rounded-lg border border-[#202020] bg-[#202020] px-3 py-2 text-xs font-medium leading-5 text-[#fffdf5] shadow-xl group-hover/help:block group-focus/help:block">
        {help}
      </span>
    </span>
  )
}

export default function FieldLabel({
  children,
  help,
  className = 'mb-2 block text-sm font-semibold text-dark-light',
  htmlFor,
}) {
  return (
    <label className={className} htmlFor={htmlFor}>
      <span className="inline-flex min-w-0 items-center gap-1.5 align-middle">
        <span className="inline-flex min-w-0 items-center">{children}</span>
        <FieldHelpIcon help={help} />
      </span>
    </label>
  )
}
