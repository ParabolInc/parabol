import {type ReactNode, useEffect, useRef} from 'react'
import {commitLocalUpdate} from 'relay-runtime'
import useAtmosphere from '../../hooks/useAtmosphere'
import type {RefCallbackInstance} from '../../types/generics'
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
  const {id: reflectionId} = reflection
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
  if (staticIdx === -1) return null
  return (
    <div
      className='p-1.5'
      style={{zIndex: staticReflections.length - staticIdx - 1}}
      id={reflection.id}
      ref={setRef}
      onClick={setIsEditing(reflection.id)}
    >
      <div className='relative'>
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
  )
}

export default ExpandedReflection
