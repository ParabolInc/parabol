import graphql from 'babel-plugin-relay/macro'
import {AnimatePresence} from 'motion/react'
import {type CSSProperties, type RefObject, useEffect, useMemo, useRef, useState} from 'react'
import {commitLocalUpdate, useFragment} from 'react-relay'
import type {ReflectionGroup_meeting$key} from '../../__generated__/ReflectionGroup_meeting.graphql'
import type {ReflectionGroup_reflectionGroup$key} from '../../__generated__/ReflectionGroup_reflectionGroup.graphql'
import useAtmosphere from '../../hooks/useAtmosphere'
import useEventCallback from '../../hooks/useEventCallback'
import useExpandedReflections from '../../hooks/useExpandedReflections'
import {PortalStatus} from '../../hooks/usePortal'
import useSlotHeightTransition from '../../hooks/useSlotHeightTransition'
import {
  DragAttribute,
  ElementWidth,
  ReflectionStackPerspective,
  Times
} from '../../types/constEnums'
import {cn} from '../../ui/cn'
import {GROUP, VOTE} from '../../utils/constants'
import getReflectionGroupColors from '../../utils/getReflectionGroupColors'
import getVotesRoom from '../../utils/retroGroup/getVotesRoom'
import type {SwipeColumn} from '../GroupingKanban'
import type {OpenSpotlight} from '../GroupingKanbanColumn'
import ReflectionGroupHeader from '../ReflectionGroupHeader'
import ReflectionGroupVoting from '../ReflectionGroupVoting'
import ExpandedReflectionStack from '../RetroReflectPhase/ExpandedReflectionStack'
import DraggableReflectionCard from './DraggableReflectionCard'
import GroupColorMarker from './GroupColorMarker'
import getMergePreviewColor from './getMergePreviewColor'
import ReflectionGroupCount from './ReflectionGroupCount'
import ReflectionGroupHeadline from './ReflectionGroupHeadline'
import SuggestedGroupBadge, {type SuggestedGroupBadgeState} from './SuggestedGroupBadge'
import usePendingGroupTitle from './usePendingGroupTitle'
import useSpotlightReflectionGroup from './useSpotlightReflectionGroup'

const HEADLINE_LINE_BUDGET = 6
const MAX_TITLE_LINES = 3
// The right padding of the title (pr-3) and of a card's text (px-4)
const TITLE_INSET = 12
const CARD_TEXT_INSET = 16

export const getCardStackPadding = (count: number) => {
  return Math.max(0, Math.min(3, count) - 1) * ReflectionStackPerspective.Y
}

interface Props {
  phaseRef: RefObject<HTMLDivElement | null>
  meetingRef: ReflectionGroup_meeting$key
  onHoverReflection?: (reflectionId: string | null) => void
  /** The pointer is still on this group's padding, so whatever is lit stays lit */
  onKeepHover?: () => void
  /** Merges every currently-matched group (similarity === 1) into this one. See GroupingKanban. */
  onGroupMatches?: (reflectionGroupId: string) => void
  onArmGroupMatches?: (isArmed: boolean) => void
  /** The Group button is hovered, so the source and its matches all light up together */
  isGroupMatchArmed?: boolean
  /** This group is named by a suggestion that would still merge it with another. See GroupingKanban */
  hasSuggestion?: boolean
  openSpotlight?: OpenSpotlight
  reflectionGroupRef: ReflectionGroup_reflectionGroup$key
  swipeColumn?: SwipeColumn
  reflectionIdsToHide?: string[] | null
  showDragHintAnimation?: boolean
}

const ReflectionGroup = (props: Props) => {
  const {
    meetingRef,
    onHoverReflection,
    onKeepHover,
    onGroupMatches,
    onArmGroupMatches,
    isGroupMatchArmed,
    hasSuggestion,
    openSpotlight,
    phaseRef,
    reflectionGroupRef,
    swipeColumn,
    reflectionIdsToHide,
    showDragHintAnimation
  } = props
  const meeting = useFragment(
    graphql`
      fragment ReflectionGroup_meeting on RetrospectiveMeeting {
        ...DraggableReflectionCard_meeting
        ...ReflectionGroupHeader_meeting
        ...ReflectionGroupHeadline_meeting
        ...ReflectionGroupVoting_meeting
        ...useSpotlightResults_meeting
        id
        localPhase {
          phaseType
        }
        localStage {
          isComplete
        }
        isViewerDragInProgress
        maxVotesPerGroup
        spotlightGroup {
          id
          reflections {
            isViewerDragging
          }
        }
        spotlightSearchQuery
      }
    `,
    meetingRef
  )

  const reflectionGroup = useFragment(
    graphql`
      fragment ReflectionGroup_reflectionGroup on RetroReflectionGroup {
        ...ReflectionGroupHeader_reflectionGroup
        ...ReflectionGroupHeadline_reflectionGroup
        ...ReflectionGroupVoting_reflectionGroup
        promptId
        id
        sortOrder
        titleIsUserDefined
        title
        activeReflectionGroupSimilarity
        acceptAllMergeNumber
        viewerDropTargetDragId
        reflections {
          ...DraggableReflectionCard_reflection
          ...DraggableReflectionCard_staticReflections
          ...ReflectionCard_reflection
          id
          promptId
          sortOrder
          isViewerDragging
          isDropping
          isEditing
          remoteDrag {
            dragUserId
            isSpotlight
          }
          plaintextContent
          prompt {
            question
            groupColor
          }
        }
        isExpanded
      }
    `,
    reflectionGroupRef
  )
  const groupRef = useRef<HTMLDivElement>(null)
  const {localPhase, localStage, maxVotesPerGroup, spotlightGroup} = meeting
  const {phaseType} = localPhase
  const {isComplete} = localStage
  const {
    id: reflectionGroupId,
    title,
    titleIsUserDefined,
    activeReflectionGroupSimilarity: similarityScore,
    acceptAllMergeNumber,
    viewerDropTargetDragId,
    reflections
  } = reflectionGroup
  const isSourceBeingDragged = reflections.some((r) => r.isViewerDragging)
  const spotlightGroupId = spotlightGroup?.id
  const isSpotlightSrcGroup = spotlightGroupId === reflectionGroupId
  const isBehindSpotlight = !!(spotlightGroupId && openSpotlight)
  const {isRemoteSpotlightSrc, disableDrop, visibleReflections} = useSpotlightReflectionGroup(
    meeting,
    reflectionGroup,
    isBehindSpotlight,
    reflectionIdsToHide
  )
  const headerRef = useRef<HTMLDivElement>(null)
  const [titleLineCount, setTitleLineCount] = useState(1)
  const staticReflections = useMemo(() => {
    return visibleReflections.filter(
      (reflection) =>
        !reflection.isViewerDragging && (!reflection.remoteDrag || reflection.isDropping)
    )
  }, [visibleReflections])
  const prevCountRef = useRef(staticReflections.length)
  const skipTransition = staticReflections.length < prevCountRef.current
  useEffect(() => {
    prevCountRef.current = staticReflections.length
  })
  const stackRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const {setItemsRef, scrollRef, bgRef, modalHeaderRef, portal, portalStatus, collapse, expand} =
    useExpandedReflections(groupRef, stackRef, visibleReflections.length, headerRef, boxRef)
  const atmosphere = useAtmosphere()
  const [isEditing, thisSetIsEditing] = useState(false)
  const isDragPhase = phaseType === 'group' && !isComplete
  const setIsEditing = (isEditing: boolean) => {
    thisSetIsEditing(isEditing)
    const [firstReflection] = staticReflections
    if (!firstReflection) return
    const {id: firstReflectionId} = firstReflection
    commitLocalUpdate(atmosphere, (store) => {
      const reflection = store.get(firstReflectionId)!
      reflection.setValue(isEditing, 'isEditing')
    })
  }

  const watchForClick = useEventCallback((e: MouseEvent) => {
    const target = e.target as Node
    const isClickOnGroup = groupRef.current?.contains(target)
    if (!isClickOnGroup) {
      const isClickInRoot = document.getElementById('root')?.contains(target)
      // If the click is in a portal, ignore it, it could be link editing inside tiptap, etc.
      if (isClickInRoot) {
        document.removeEventListener('click', watchForClick)
        setIsEditing(false)
      }
    }
  })
  const onClick = () => {
    if (isEditing || isRemoteSpotlightSrc) return
    const wasDrag = staticReflections.some((reflection) => reflection.isDropping)
    if (wasDrag) return
    if (visibleReflections.length === 1) {
      if (!isDragPhase) return
      setIsEditing(true)
      document.addEventListener('click', watchForClick)
    } else {
      expand()
    }
  }

  useEffect(() => {
    return () => {
      document.removeEventListener('click', watchForClick)
    }
  }, [])

  // A lone card keeps a title only when someone wrote one, so the card never repeats itself
  const showHeader =
    (titleIsUserDefined || visibleReflections.length > 1 || isEditing) && !isSpotlightSrcGroup
  // The box outlives the headline until the headline has animated out, so nothing jumps when it goes
  const [isHeadlineMounted, setIsHeadlineMounted] = useState(showHeader)
  if (showHeader && !isHeadlineMounted) {
    setIsHeadlineMounted(true)
  }
  const isTitlePending = usePendingGroupTitle(title, titleIsUserDefined, reflections.length)
  const isDropTarget = !!viewerDropTargetDragId

  // This is the hovered/source card: its matches (score === 1, on other groups) are ringed too
  const isHoverSource = similarityScore === -1 && !isSourceBeingDragged
  // Similarity resolves a reflection to its group, so any card in the stack keeps this group hovered
  const hoverReflectionId = visibleReflections[0]?.id
  // Arming the merge lights the source and every match in the button's own hover color, so the set
  // reads as one unit. Grape is categorical and doesn't flip with the theme, hence the dark variant
  const litRingClass = isGroupMatchArmed ? 'ring-grape-700 dark:ring-grape-500' : 'ring-grape-600'
  // A dropping card is visibility:hidden while its clone flies to the slot, so the group's box is
  // partly empty space. Outlining it would ring where the card is headed, not the card the viewer
  // sees — so hold every highlight until the stack has settled
  const isSettled = !visibleReflections.some((reflection) => reflection.isDropping)
  const showRing = similarityScore != null && (similarityScore > 0 || isHoverSource) && isSettled
  const mergePreviewRingClass =
    acceptAllMergeNumber != null && isSettled
      ? getMergePreviewColor(acceptAllMergeNumber).ring
      : null
  // The badge hangs off a card, so it needs one on screen to pin it to
  const hasVisibleCard = isSettled && staticReflections.length > 0
  const badgeState: SuggestedGroupBadgeState | null =
    !hasVisibleCard || (isSpotlightSrcGroup && isBehindSpotlight)
      ? null
      : acceptAllMergeNumber != null
        ? 'match'
        : isHoverSource && onGroupMatches
          ? 'source'
          : similarityScore != null && similarityScore !== -1
            ? 'match'
            : hasSuggestion
              ? 'idle'
              : null

  const isCardLanding = staticReflections.some((reflection) => reflection.isDropping)
  // Your own card lands from the moment you let go, before the server says it's no longer being dragged
  const landingReflection = visibleReflections.find((reflection) => reflection.isDropping)
  const isLoneCardLifted =
    visibleReflections.length === 1 &&
    staticReflections.length === 0 &&
    !visibleReflections[0]!.remoteDrag?.isSpotlight
  // A group made by dropping a card grows its card from nothing, so its spacing grows in with it
  const [isLoneCardLanding, setIsLoneCardLanding] = useState(
    () => staticReflections.length === 1 && !!staticReflections[0]!.isDropping
  )
  useEffect(() => {
    if (!isLoneCardLanding) return
    const frameId = requestAnimationFrame(() => setIsLoneCardLanding(false))
    return () => cancelAnimationFrame(frameId)
  }, [isLoneCardLanding])
  const isForming = isCardLanding && staticReflections.length === 2
  const markerColors = getReflectionGroupColors(reflections.map(({prompt}) => prompt.groupColor))
  const settledMarkerColors = getReflectionGroupColors(
    reflections.filter(({isDropping}) => !isDropping).map(({prompt}) => prompt.groupColor)
  )
  const markerLabel = markerColors
    .map((color) => reflections.find(({prompt}) => prompt.groupColor === color)?.prompt.question)
    .join(' · ')
  const lineBudget = HEADLINE_LINE_BUDGET - Math.min(titleLineCount, MAX_TITLE_LINES)
  const showCount =
    showHeader && (phaseType === GROUP || phaseType === VOTE) && reflections.length > 1
  // While opening starts and closing ends, the open cards line up with the closed group
  const isStacked = portalStatus === PortalStatus.Mounted || portalStatus === PortalStatus.Exiting
  const votesStyle =
    phaseType === VOTE
      ? ({
          '--votes-room': `${getVotesRoom(maxVotesPerGroup, isHeadlineMounted ? TITLE_INSET : CARD_TEXT_INSET)}px`
        } as CSSProperties)
      : undefined
  const frontSlotRef = useRef<HTMLDivElement>(null)
  useSlotHeightTransition(
    frontSlotRef,
    isHeadlineMounted && staticReflections.length > 0 && !isEditing,
    Times.REFLECTION_GROUP_RESIZE_DURATION
  )

  return (
    <>
      {portal(
        <ExpandedReflectionStack
          header={
            <ReflectionGroupHeader
              ref={modalHeaderRef}
              meeting={meeting}
              portalStatus={portalStatus}
              reflectionGroup={reflectionGroup}
              isTitlePending={isTitlePending}
              style={votesStyle}
            />
          }
          marker={<GroupColorMarker colors={markerColors} label={markerLabel} />}
          isStacked={isStacked}
          count={
            <AnimatePresence initial={false}>
              {isStacked && showCount && (
                <ReflectionGroupCount key='count' count={reflections.length} />
              )}
            </AnimatePresence>
          }
          phaseRef={phaseRef}
          staticReflections={staticReflections}
          reflections={visibleReflections}
          scrollRef={scrollRef}
          bgRef={bgRef}
          setItemsRef={setItemsRef}
          closePortal={collapse}
          meeting={meeting}
          reflectionGroupId={reflectionGroupId}
          openSpotlight={openSpotlight}
          isBehindSpotlight={isBehindSpotlight}
        />
      )}
      <div
        className={cn(
          'relative h-max transition-[padding] duration-1000',
          // A lone card that's been lifted collapses its slot, so its spacing goes with it
          isLoneCardLifted || isLoneCardLanding ? 'py-0' : 'py-1.5'
        )}
        {...(disableDrop ? null : {[DragAttribute.DROPPABLE]: reflectionGroupId})}
        ref={groupRef}
        // Neighboring groups' padding meets, so a pointer between two cards is always on one of
        // them and whichever group is lit stays lit, however slowly it crosses
        onMouseEnter={onKeepHover}
        onMouseLeave={() => onHoverReflection?.(null)}
      >
        <div
          className={cn(
            'relative isolate rounded',
            (showRing || isDropTarget || mergePreviewRingClass) && 'ring-2',
            isDropTarget
              ? 'ring-accent-strong'
              : (mergePreviewRingClass ?? (showRing && litRingClass))
          )}
          // Only reaching the title, a card or the badge lights the group
          onMouseEnter={() => {
            if (hoverReflectionId) onHoverReflection?.(hoverReflectionId)
          }}
          style={{
            paddingBottom:
              isSpotlightSrcGroup && !isBehindSpotlight
                ? 0
                : getCardStackPadding(staticReflections.length),
            transition: `padding-bottom ${
              skipTransition
                ? Times.REFLECTION_GROUP_RESIZE_DURATION
                : Times.REFLECTION_DROP_DURATION
            }ms, box-shadow 150ms ease`
          }}
        >
          <div
            className={cn(
              'relative w-74 max-w-full rounded-card transition-shadow duration-200',
              isHeadlineMounted && 'bg-surface-group shadow-[var(--shadow-card)]',
              isDropTarget && 'shadow-[var(--shadow-card-raised)]'
            )}
            style={votesStyle}
            onClick={onClick}
            ref={boxRef}
          >
            {isHeadlineMounted && (
              <GroupColorMarker
                colors={markerColors}
                initialColors={settledMarkerColors}
                label={markerLabel}
              />
            )}
            <AnimatePresence initial={false} onExitComplete={() => setIsHeadlineMounted(false)}>
              {showHeader && (
                <ReflectionGroupHeadline
                  key='headline'
                  ref={headerRef}
                  meeting={meeting}
                  reflectionGroup={reflectionGroup}
                  isDropTarget={isDropTarget}
                  isHidden={portalStatus !== PortalStatus.Exited}
                  isTitlePending={isTitlePending}
                  onLineCountChange={setTitleLineCount}
                />
              )}
            </AnimatePresence>
            <div
              className={cn(
                'relative',
                isHeadlineMounted && 'rounded-b-card bg-surface-group-card'
              )}
              ref={stackRef}
            >
              <AnimatePresence initial={false}>
                {showCount && (
                  <ReflectionGroupCount
                    key='count'
                    count={reflections.length}
                    isForming={isForming}
                    landingReflectionId={landingReflection?.id}
                    landingMs={
                      landingReflection?.remoteDrag
                        ? Times.REFLECTION_REMOTE_DROP_DURATION
                        : Times.REFLECTION_DROP_DURATION
                    }
                    isHidden={portalStatus !== PortalStatus.Exited || isBehindSpotlight}
                  />
                )}
              </AnimatePresence>
              {visibleReflections.map((reflection) => {
                const staticIdx = staticReflections.indexOf(reflection)
                const {id: reflectionId, isDropping} = reflection
                const isHidden =
                  staticIdx === -1 || isDropping || (isSpotlightSrcGroup && isBehindSpotlight)
                const isFront =
                  staticIdx === 0 || (staticIdx === -1 && visibleReflections.length === 1)
                const multiple = Math.max(0, Math.min(staticIdx, 2))
                const scaleX =
                  (ElementWidth.REFLECTION_CARD - ReflectionStackPerspective.X * multiple * 2) /
                  ElementWidth.REFLECTION_CARD
                const translateY = ReflectionStackPerspective.Y * multiple
                return (
                  <div
                    key={reflectionId}
                    ref={isFront ? frontSlotRef : undefined}
                    className={cn(
                      'bottom-0 left-0 outline-0',
                      isFront ? 'relative' : 'absolute [&_[data-card-action]]:invisible',
                      isHidden && 'invisible'
                    )}
                    style={{
                      transform: `translateY(${translateY}px) scaleX(${scaleX})`,
                      transition:
                        isHidden || skipTransition
                          ? undefined
                          : `transform ${Times.REFLECTION_DROP_DURATION}ms`,
                      // The back cards tuck under the headline card, so its shadow falls on them
                      zIndex: isFront ? 1 : -multiple
                    }}
                  >
                    <DraggableReflectionCard
                      key={reflection.id}
                      staticIdx={staticIdx}
                      isClipped={staticIdx > 0 || isRemoteSpotlightSrc}
                      isEmbedded={isHeadlineMounted && staticIdx === 0}
                      hasVotes={phaseType === VOTE && !isHeadlineMounted}
                      lineBudget={showHeader && staticIdx === 0 ? lineBudget : undefined}
                      isDraggable={staticIdx === 0 && !isRemoteSpotlightSrc}
                      meeting={meeting}
                      openSpotlight={openSpotlight}
                      reflection={reflection}
                      staticReflections={staticReflections}
                      swipeColumn={swipeColumn}
                      showDragHintAnimation={showDragHintAnimation}
                    />
                  </div>
                )
              })}
            </div>
            {!isHeadlineMounted && (
              <div
                className={cn(
                  'pointer-events-none absolute inset-0 z-2 rounded-card bg-callout-info-fill opacity-0 transition-opacity duration-200',
                  isDropTarget && 'opacity-100'
                )}
              />
            )}
          </div>
          {phaseType === VOTE && (
            // Outside the box, so a click here can't open the group
            <div className='absolute top-2 right-2 z-10'>
              <ReflectionGroupVoting meeting={meeting} reflectionGroup={reflectionGroup} />
            </div>
          )}
          <AnimatePresence>
            {badgeState && (
              <SuggestedGroupBadge
                state={badgeState}
                isGroupMatchArmed={isGroupMatchArmed}
                mergeNumber={acceptAllMergeNumber}
                onGroup={() => onGroupMatches?.(reflectionGroupId)}
                onHoverGroup={() => {
                  if (hoverReflectionId) onHoverReflection?.(hoverReflectionId)
                  onArmGroupMatches?.(true)
                }}
                onLeaveGroup={() => onArmGroupMatches?.(false)}
              />
            )}
          </AnimatePresence>
        </div>
      </div>
    </>
  )
}

export default ReflectionGroup
