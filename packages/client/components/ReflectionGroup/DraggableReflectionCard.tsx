import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import useSpotlightResults from '~/hooks/useSpotlightResults'
import type {DraggableReflectionCard_meeting$key} from '../../__generated__/DraggableReflectionCard_meeting.graphql'
import type {DraggableReflectionCard_reflection$key} from '../../__generated__/DraggableReflectionCard_reflection.graphql'
import type {DraggableReflectionCard_staticReflections$key} from '../../__generated__/DraggableReflectionCard_staticReflections.graphql'
import useDraggableReflectionCard from '../../hooks/useDraggableReflectionCard'
import type {SwipeColumn} from '../GroupingKanban'
import type {OpenSpotlight} from '../GroupingKanbanColumn'
import ReflectionCard from '../ReflectionCard/ReflectionCard'

export interface DropZoneBBox {
  height: number
  top: number
  bottom: number
  width: number
}

const makeDragState = () => ({
  id: '',
  cardOffsetX: 0,
  cardOffsetY: 0,
  clientY: 0, // used for scrollZone
  clone: null as null | HTMLDivElement,
  isDrag: false,
  longpressed: null as null | boolean,
  longpressTimeout: undefined as undefined | number,
  ref: null as null | HTMLDivElement,
  startX: 0,
  startY: 0,
  wasDropping: false,
  targets: [] as TargetBBox[],
  prevTargetId: '',
  dropTargetGroupId: '',
  isBroadcasting: false,
  dropZoneEl: null as null | HTMLDivElement,
  // dropZoneId: '',
  dropZoneBBox: null as null | DropZoneBBox,
  timeout: null as null | number
})

export type ReflectionDragState = ReturnType<typeof makeDragState>

interface Props {
  isClipped?: boolean
  isEmbedded?: boolean
  hasVotes?: boolean
  lineBudget?: number
  isDraggable?: boolean
  meeting: DraggableReflectionCard_meeting$key
  onHoverReflection?: (reflectionId: string | null) => void
  openSpotlight?: OpenSpotlight
  reflection: DraggableReflectionCard_reflection$key
  staticIdx?: number
  staticReflections: DraggableReflectionCard_staticReflections$key | null
  swipeColumn?: SwipeColumn
  isExpanded?: boolean
  showDragHintAnimation?: boolean
}

export interface TargetBBox {
  targetId: string
  top: number
  bottom: number
  left: number
  height: number
}

const DraggableReflectionCard = (props: Props) => {
  const {
    isClipped,
    isEmbedded,
    hasVotes,
    lineBudget,
    reflection: reflectionRef,
    staticIdx = 0,
    staticReflections: staticReflectionsRef,
    meeting: meetingRef,
    onHoverReflection,
    openSpotlight,
    isDraggable,
    isExpanded,
    swipeColumn,
    showDragHintAnimation
  } = props
  const staticReflections = useFragment(
    graphql`
      fragment DraggableReflectionCard_staticReflections on RetroReflection @relay(plural: true) {
        id
        reflectionGroupId
      }
    `,
    staticReflectionsRef
  )
  const reflection = useFragment(
    graphql`
      fragment DraggableReflectionCard_reflection on RetroReflection {
        ...ReflectionCard_reflection
        ...RemoteReflection_reflection
        id
        isEditing
        promptId
        isViewerDragging
        isViewerCreator
        isDropping
        reflectionGroupId
        remoteDrag {
          dragUserId
          dragUserName
          isSpotlight
          targetId
        }
      }
    `,
    reflectionRef
  )
  const meeting = useFragment(
    graphql`
      fragment DraggableReflectionCard_meeting on RetrospectiveMeeting {
        ...ReflectionCard_meeting
        ...RemoteReflection_meeting
        ...useSpotlightResults_meeting
        id
        teamId
        localStage {
          isComplete
          phaseType
        }
        phases {
          stages {
            isComplete
            phaseType
          }
        }
        spotlightGroup {
          id
        }
        spotlightReflectionId
      }
    `,
    meetingRef
  )
  const {teamId, localStage, spotlightGroup, spotlightReflectionId} = meeting
  const {isComplete, phaseType} = localStage
  const {id: reflectionId, isDropping, isEditing, remoteDrag} = reflection
  const spotlightGroupId = spotlightGroup?.id
  const isSpotlightOpen = !!spotlightGroupId
  const isInSpotlight = !openSpotlight
  const staticReflectionCount = staticReflections?.length || 0
  const [drag] = useState(makeDragState)
  const spotlightResultGroups = useSpotlightResults(meeting)
  const isReflectionIdInSpotlight =
    spotlightResultGroups != null &&
    (reflectionId === spotlightReflectionId ||
      spotlightResultGroups.some(({reflections}) =>
        reflections?.some(({id}) => id === reflectionId)
      ))
  const {onMouseDown} = useDraggableReflectionCard(
    meeting,
    reflection,
    drag,
    staticIdx,
    teamId,
    staticReflectionCount,
    swipeColumn
  )
  const canHandleDrag = phaseType === 'group' && !isComplete && isDraggable
  const showDragCursor = isDraggable && canHandleDrag && !isEditing && !isDropping
  // In Reflect and Discuss, a single card never sits beside a group it could join
  const hasGroupCardColor =
    phaseType === 'discuss' ? staticReflectionCount > 1 : phaseType !== 'reflect'
  // slow state updates can mean we miss an onMouseDown event
  const handleDrag = canHandleDrag ? onMouseDown : undefined
  return (
    <div
      className={showDragCursor ? 'cursor-grab' : undefined}
      ref={(c) => {
        const isPriorityCard =
          !isSpotlightOpen || (!isReflectionIdInSpotlight && remoteDrag) || isInSpotlight
        if (isPriorityCard) {
          drag.ref = c
        }
      }}
      onMouseDown={handleDrag}
      onTouchStart={handleDrag}
      onMouseEnter={() => onHoverReflection?.(reflectionId)}
      onMouseLeave={() => onHoverReflection?.(null)}
    >
      <ReflectionCard
        reflectionRef={reflection}
        hasGroupCardColor={hasGroupCardColor}
        isClipped={isClipped}
        isEmbedded={isEmbedded}
        hasVotes={hasVotes}
        lineBudget={lineBudget}
        meetingRef={meeting}
        openSpotlight={openSpotlight}
        groupSize={staticReflectionCount}
        isExpanded={isExpanded}
        showDragHintAnimation={showDragHintAnimation}
      />
    </div>
  )
}

export default DraggableReflectionCard
