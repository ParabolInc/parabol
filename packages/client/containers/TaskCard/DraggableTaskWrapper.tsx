import {Draggable, type DraggableStateSnapshot} from '@hello-pangea/dnd'
import type {CSSProperties, ReactNode} from 'react'
import {cn} from '../../ui/cn'
import isTempId from '../../utils/relay/isTempId'

interface Props {
  draggableId: string
  index: number
  className?: string
  style?: CSSProperties
  measureRef?: (element: HTMLElement | null) => void
  children(dragSnapshot: DraggableStateSnapshot): ReactNode
}

const DraggableTaskWrapper = (props: Props) => {
  const {draggableId, index, className, style, measureRef, children} = props
  return (
    <Draggable
      draggableId={draggableId}
      index={index}
      isDragDisabled={isTempId(draggableId)}
      disableInteractiveElementBlocking={false}
    >
      {(dragProvided, dragSnapshot) => (
        <div
          data-index={index}
          className={cn('px-3 py-1.5 outline-none', className)}
          ref={(element) => {
            dragProvided.innerRef(element)
            measureRef?.(element)
          }}
          {...dragProvided.draggableProps}
          {...dragProvided.dragHandleProps}
          style={{...dragProvided.draggableProps.style, ...style}}
        >
          {children(dragSnapshot)}
        </div>
      )}
    </Draggable>
  )
}

export default DraggableTaskWrapper
