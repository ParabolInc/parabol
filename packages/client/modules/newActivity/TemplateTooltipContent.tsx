import {computePosition, flip, offset, type Placement, shift} from '@floating-ui/dom'
import {type ReactNode, useLayoutEffect, useRef, useState} from 'react'
import {createPortal} from 'react-dom'
import {cn} from '../../ui/cn'

export interface TooltipAnchorPoint {
  x: number
  y: number
}

interface Props {
  id: string
  anchorPoint: TooltipAnchorPoint
  children: ReactNode
}

interface TooltipPosition {
  left: number
  top: number
  placement: Placement
}

const POINTER_GAP = 16
const TOOLTIP_PADDING = 12
const VIEWPORT_PADDING = 8

const TemplateTooltipContent = (props: Props) => {
  const {id, anchorPoint, children} = props
  const tooltipRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<TooltipPosition | null>(null)
  useLayoutEffect(() => {
    const tooltip = tooltipRef.current
    if (!tooltip) return
    let isCurrent = true
    const anchorRect = new DOMRect(anchorPoint.x, anchorPoint.y, 0, 0)
    computePosition({getBoundingClientRect: () => anchorRect}, tooltip, {
      placement: 'right-start',
      strategy: 'fixed',
      middleware: [
        offset({mainAxis: POINTER_GAP, crossAxis: -TOOLTIP_PADDING}),
        flip({crossAxis: false, fallbackPlacements: ['left-start'], padding: VIEWPORT_PADDING}),
        shift({crossAxis: true, padding: VIEWPORT_PADDING})
      ]
    }).then(({x, y, placement}) => {
      if (isCurrent) setPosition({left: x, top: y, placement})
    })
    return () => {
      isCurrent = false
    }
  }, [anchorPoint])
  return createPortal(
    <div
      ref={tooltipRef}
      id={id}
      role='tooltip'
      style={position ? {left: position.left, top: position.top} : undefined}
      className={cn(
        'pointer-events-none fixed top-0 left-0 z-tooltip hidden w-max max-w-96 rounded-lg border border-hairline bg-surface-raised p-3 text-fg-primary shadow-lg md:block',
        position ? 'animate-scale-in motion-reduce:animate-none' : 'invisible',
        position?.placement === 'left-start' ? 'origin-top-right' : 'origin-top-left'
      )}
    >
      {children}
    </div>,
    document.body
  )
}

export default TemplateTooltipContent
