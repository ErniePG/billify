import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { HelpCircle } from 'lucide-react'

export function FieldHelpIcon({ help }) {
  const tooltipId = useId()
  const triggerRef = useRef(null)
  const tooltipRef = useRef(null)
  const [isVisible, setIsVisible] = useState(false)
  const [position, setPosition] = useState(null)

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current
    const tooltip = tooltipRef.current
    if (!trigger || !tooltip) return

    const triggerRect = trigger.getBoundingClientRect()
    const tooltipRect = tooltip.getBoundingClientRect()
    const viewportPadding = 12
    const gap = 8
    const centeredLeft = triggerRect.left + triggerRect.width / 2 - tooltipRect.width / 2
    const maxLeft = window.innerWidth - tooltipRect.width - viewportPadding
    const left = Math.max(viewportPadding, Math.min(centeredLeft, maxLeft))
    const belowTop = triggerRect.bottom + gap
    const aboveTop = triggerRect.top - tooltipRect.height - gap
    const top =
      belowTop + tooltipRect.height + viewportPadding <= window.innerHeight
        ? belowTop
        : Math.max(viewportPadding, aboveTop)

    setPosition({ left, top })
  }, [])

  useLayoutEffect(() => {
    if (!isVisible) return undefined

    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)

    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [isVisible, help, updatePosition])

  if (!help) return null

  const tooltip =
    isVisible && typeof document !== 'undefined'
      ? createPortal(
          <span
            id={tooltipId}
            ref={tooltipRef}
            role="tooltip"
            className="pointer-events-none fixed z-[1000] w-64 max-w-[min(16rem,calc(100vw-2rem))] whitespace-normal rounded-lg border border-[#202020] bg-[#202020] px-3 py-2 text-xs font-medium leading-5 text-[#fffdf5] opacity-0 shadow-xl transition-opacity data-[ready=true]:opacity-100"
            data-ready={Boolean(position)}
            style={{
              left: position?.left ?? -9999,
              top: position?.top ?? -9999,
            }}
          >
            {help}
          </span>,
          document.body
        )
      : null

  return (
    <span
      ref={triggerRef}
      aria-label={help}
      aria-describedby={isVisible ? tooltipId : undefined}
      className="inline-flex shrink-0 items-center"
      onBlur={() => setIsVisible(false)}
      onFocus={() => setIsVisible(true)}
      onMouseEnter={() => setIsVisible(true)}
      onMouseLeave={() => setIsVisible(false)}
      tabIndex={0}
    >
      <HelpCircle className="h-4 w-4 rounded-full text-primary-600 transition hover:text-primary-700" />
      {tooltip}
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
