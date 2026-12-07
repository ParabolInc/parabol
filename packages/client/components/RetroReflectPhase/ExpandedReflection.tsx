import {type ReactNode, useEffect, useRef} from 'react'
import {commitLocalUpdate} from 'relay-runtime'
import useAtmosphere from '../../hooks/useAtmosphere'
import useSlotHeightTransition from '../../hooks/useSlotHeightTransition'
import {Times} from '../../types/constEnums'
import type {RefCallbackInstance} from '../../types/generics'
import {cn} from '../../ui/cn'
import type {OpenSpotlight} from '../GroupingKanbanColumn'
import DraggableReflectionCard from '../ReflectionGroup/DraggableReflectionCard'

interface Props {
  count?: ReactNode
  idx: number
  reflection: any
  meeting: any
  openSpotlight?: OpenSpotlight
  setItemsRef: (idx: number) => (c: RefCallbackInstance) => void
  staticReflections: readonly any[]
}

// this isEditing logic is a little verbose, could use a rewrite
const ExpandedReflection = (props: Props) => {
  const {count, reflection, meeting, openSpotlight, setItemsRef, idx, staticReflections} = props
  const {id: reflectionId, isEditing} = reflection
  const staticIdx = staticReflections.indexOf(reflection)
  const atmosphere = useAtmosphere()
  const watchForClickRef = useRef<((e: MouseEvent) => void) | null>(null)
  const setIsEditing = (reflectionId: string) => () => {
    const watchForClick = (e: MouseEvent) => {
      const isClickOnCard = e.composedPath().find((el) => el === cardRef.current)
      if (!isClickOnCard) {
        document.removeEventListener('click', watchForClick)
        watchForClickRef.current = null
        commitLocalUpdate(atmosphere, (store) => {
          const reflection = store.get(reflectionId)
          if (!reflection) return
          reflection.setValue(false, 'isEditing')
        })
      }
    }
    if (watchForClickRef.current) {
      document.removeEventListener('click', watchForClickRef.current)
    }
    watchForClickRef.current = watchForClick
    document.addEventListener('click', watchForClick)
    commitLocalUpdate(atmosphere, (store) => {
      const reflection = store.get(reflectionId)
      if (!reflection) return
      reflection.setValue(true, 'isEditing')
    })
  }
  const cardRef = useRef<HTMLDivElement>(undefined)
  const setRef = (c: HTMLDivElement) => {
    setItemsRef(idx)(c)
    cardRef.current = c
  }
  const slotRef = useRef<HTMLDivElement>(null)
  // A lifted card's slot closes as slowly as a lone card's on the board, and opens again if the card comes back
  useSlotHeightTransition(slotRef, !isEditing, Times.REFLECTION_DROP_DURATION)
  useEffect(() => {
    return () => {
      if (watchForClickRef.current) {
        document.removeEventListener('click', watchForClickRef.current)
        watchForClickRef.current = null
      }
      commitLocalUpdate(atmosphere, (store) => {
        const reflection = store.get(reflectionId)
        if (!reflection) return
        reflection.setValue(false, 'isEditing')
      })
    }
  }, [])
  const isLifted = staticIdx === -1
  return (
    <div
      ref={slotRef}
      className='w-full'
      style={isLifted ? undefined : {zIndex: staticReflections.length - staticIdx - 1}}
    >
      {isLifted ? (
        <div />
      ) : (
        <div
          className='p-1.5'
          id={reflection.id}
          ref={setRef}
          onClick={setIsEditing(reflection.id)}
        >
          {/* Hidden while its flying copy lands on it, as on the board */}
          <div className={cn('relative', reflection.isDropping && 'invisible')}>
            {staticIdx === 0 && count}
            <DraggableReflectionCard
              isDraggable
              isExpanded
              meeting={meeting}
              openSpotlight={openSpotlight}
              reflection={reflection}
              staticIdx={staticIdx}
              staticReflections={staticReflections}
            />
          </div>
        </div>
      )}
    </div>
  )
}

export default ExpandedReflection
