import type * as React from 'react'
import {
  type ReactNode,
  type Ref,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef
} from 'react'
import {DragAttribute} from '../../types/constEnums'
import type {RefCallbackInstance} from '../../types/generics'
import {cn} from '../../ui/cn'
import type {OpenSpotlight} from '../GroupingKanbanColumn'
import ExpandedReflection from './ExpandedReflection'
import getBBox from './getBBox'

interface Props {
  closePortal: () => void
  /** Only a group has one. A group also takes its closed look and dims the board behind it */
  header?: ReactNode
  /** Goes on the front card, where it sits in the closed group */
  count?: ReactNode
  /** The group's color marker, for the corner */
  marker?: ReactNode
  /** Opening has just started or closing is underway, so the board isn't dimmed */
  isStacked?: boolean
  phaseRef: RefObject<HTMLDivElement | null>
  staticReflections: readonly any[]
  reflections: readonly any[]
  meeting: any
  scrollRef: Ref<HTMLDivElement>
  bgRef: Ref<HTMLDivElement>
  setItemsRef: (idx: number) => (c: RefCallbackInstance) => void
  reflectionGroupId?: string
  openSpotlight?: OpenSpotlight
  isBehindSpotlight?: boolean
}

const ExpandedReflectionStack = (props: Props) => {
  const {
    header,
    count,
    marker,
    isStacked,
    staticReflections,
    phaseRef,
    scrollRef,
    setItemsRef,
    bgRef,
    closePortal,
    reflections,
    reflectionGroupId,
    meeting,
    openSpotlight,
    isBehindSpotlight
  } = props
  const isGroup = !!header
  const phaseBBox = useMemo(() => {
    return getBBox(phaseRef.current)
  }, [phaseRef.current])
  const viewRef = useRef<HTMLDivElement>(null)
  // The line under the title is drawn on the background, so it stays with the background's edges as that grows
  useLayoutEffect(() => {
    const view = viewRef.current
    const headerEl = view?.firstElementChild
    if (!view || !(headerEl instanceof HTMLElement) || !isGroup) return
    const setHeaderHeight = () => {
      view.style.setProperty('--header-height', `${headerEl.offsetHeight}px`)
    }
    setHeaderHeight()
    const observer = new ResizeObserver(setHeaderHeight)
    observer.observe(headerEl)
    return () => observer.disconnect()
  }, [phaseBBox])
  useEffect(() => {
    const handleKeydown = (e: KeyboardEvent) => {
      const {activeElement, body} = document
      if (e.key === 'Escape' && activeElement === body) {
        closePortal()
      }
    }
    document.addEventListener('keydown', handleKeydown)
    return () => {
      document.removeEventListener('keydown', handleKeydown)
    }
  }, [])
  if (!phaseBBox) return null

  const closeOnEdge = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) closePortal()
  }
  return (
    <div className='absolute top-0 left-0 z-dialog h-full w-full'>
      {/* use phaseBBox to center in the phase, not the screen (ignores left nav & fac nav bar) */}
      <div
        className='absolute z-dialog flex items-center justify-center'
        style={{
          top: phaseBBox.top,
          left: phaseBBox.left,
          width: phaseBBox.width,
          height: phaseBBox.height
        }}
      >
        <div
          className={cn(
            'fixed inset-0',
            isGroup && 'bg-slate-700/40 transition-opacity duration-500 ease-out dark:bg-black/50',
            isGroup && isStacked && 'opacity-0 duration-300'
          )}
          onClick={closePortal}
        />
        <div
          ref={viewRef}
          className='relative isolate flex max-h-[calc(100vh-32px)] flex-col'
          {...(isBehindSpotlight ? null : {[DragAttribute.DROPPABLE]: reflectionGroupId})}
        >
          {header}
          <div
            className='flex w-min flex-wrap overflow-y-auto overflow-x-hidden p-1.5'
            ref={scrollRef}
            onClick={closeOnEdge}
          >
            {reflections.map((reflection, idx) => {
              return (
                <ExpandedReflection
                  key={reflection.id}
                  count={count}
                  reflection={reflection}
                  meeting={meeting}
                  openSpotlight={openSpotlight}
                  idx={idx}
                  setItemsRef={setItemsRef}
                  staticReflections={staticReflections}
                />
              )
            })}
          </div>
          {/* z-[-1] keeps the scrollbar visible */}
          <div ref={bgRef} className='absolute inset-0 z-[-1]'>
            <div
              data-flip='fill'
              className={cn(
                'absolute inset-0 origin-top-left',
                isGroup
                  ? 'rounded-lg bg-surface-group-open shadow-dialog dark:shadow-[inset_0_0_0_1px_var(--color-hairline-strong),inset_0_1px_0_rgb(255_255_255/0.05),var(--shadow-dialog)]'
                  : 'rounded bg-slate-700/80'
              )}
            />
            {isGroup && (
              <>
                <div
                  data-flip='corner'
                  className='absolute top-0 left-0 h-4 w-4 overflow-hidden rounded-tl-lg'
                >
                  {marker}
                </div>
                <div
                  data-flip='line'
                  className='absolute inset-x-0 top-[calc(var(--header-height)-1px)] h-px origin-left bg-hairline-strong dark:bg-hairline'
                />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default ExpandedReflectionStack
