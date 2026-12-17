import {Slot} from '@radix-ui/react-slot'
import {
  type FocusEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState
} from 'react'
import TemplateTooltipContent, {type TooltipAnchorPoint} from './TemplateTooltipContent'

interface Props {
  children: ReactElement
  content: ReactNode
}

const OPEN_DELAY_MS = 300
const TOOLTIP_OPEN_EVENT = 'templateTooltipOpen'

const TemplateTooltip = (props: Props) => {
  const {children, content} = props
  const tooltipId = useId()
  const triggerRef = useRef<HTMLElement>(null)
  const pointerPositionRef = useRef<TooltipAnchorPoint | null>(null)
  const openTimerRef = useRef<number | undefined>(undefined)
  const isPressedRef = useRef(false)
  const [anchorPoint, setAnchorPoint] = useState<TooltipAnchorPoint | null>(null)

  const close = () => {
    window.clearTimeout(openTimerRef.current)
    openTimerRef.current = undefined
    setAnchorPoint(null)
  }
  useEffect(() => () => window.clearTimeout(openTimerRef.current), [])
  useEffect(() => {
    if (!anchorPoint) return
    document.dispatchEvent(new CustomEvent(TOOLTIP_OPEN_EVENT, {detail: tooltipId}))
    const listenerAbortController = new AbortController()
    const {signal} = listenerAbortController
    const closeForOtherTooltip = (event: Event) => {
      if (event instanceof CustomEvent && event.detail !== tooltipId) setAnchorPoint(null)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAnchorPoint(null)
    }
    const closeOnScroll = (event: Event) => {
      if (event.target instanceof Node && event.target.contains(triggerRef.current)) {
        setAnchorPoint(null)
      }
    }
    document.addEventListener(TOOLTIP_OPEN_EVENT, closeForOtherTooltip, {signal})
    document.addEventListener('keydown', closeOnEscape, {signal})
    window.addEventListener('scroll', closeOnScroll, {capture: true, signal})
    return () => listenerAbortController.abort()
  }, [anchorPoint, tooltipId])

  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'touch') return
    pointerPositionRef.current = {x: event.clientX, y: event.clientY}
    if (anchorPoint || isPressedRef.current || openTimerRef.current !== undefined) return
    openTimerRef.current = window.setTimeout(() => {
      openTimerRef.current = undefined
      setAnchorPoint(pointerPositionRef.current)
    }, OPEN_DELAY_MS)
  }
  const handlePointerLeave = () => {
    isPressedRef.current = false
    close()
  }
  const handlePointerDown = () => {
    isPressedRef.current = true
    close()
  }
  const handleFocus = (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.matches(':focus-visible')) return
    const {left, top, width, height} = event.currentTarget.getBoundingClientRect()
    setAnchorPoint({x: left + width / 2, y: top + height / 2})
  }
  return (
    <>
      <Slot
        ref={triggerRef}
        aria-describedby={anchorPoint ? tooltipId : undefined}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerDown={handlePointerDown}
        onFocus={handleFocus}
        onBlur={close}
      >
        {children}
      </Slot>
      {anchorPoint && (
        <TemplateTooltipContent id={tooltipId} anchorPoint={anchorPoint}>
          {content}
        </TemplateTooltipContent>
      )}
    </>
  )
}

export default TemplateTooltip
