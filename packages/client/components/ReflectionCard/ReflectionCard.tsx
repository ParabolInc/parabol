import {isNodeEmpty} from '@tiptap/core'
import {Node as ProseMirrorNode} from '@tiptap/pm/model'
import graphql from 'babel-plugin-relay/macro'
import {type MouseEvent, useContext, useEffect, useMemo, useRef, useState} from 'react'
import {commitLocalUpdate, useFragment} from 'react-relay'
import type {
  NewMeetingPhaseTypeEnum,
  ReflectionCard_meeting$key
} from '~/__generated__/ReflectionCard_meeting.graphql'
import AddReactjiToReactableMutation from '~/mutations/AddReactjiToReactableMutation'
import isDemoRoute from '~/utils/isDemoRoute'
import type {ReflectionCard_reflection$key} from '../../__generated__/ReflectionCard_reflection.graphql'
import useAtmosphere from '../../hooks/useAtmosphere'
import useBreakpoint from '../../hooks/useBreakpoint'
import useEventCallback from '../../hooks/useEventCallback'
import useHasOverflowed from '../../hooks/useHasOverflowed'
import useMutationProps from '../../hooks/useMutationProps'
import {useTipTapReflectionEditor} from '../../hooks/useTipTapReflectionEditor'
import EditReflectionMutation from '../../mutations/EditReflectionMutation'
import RemoveReflectionMutation from '../../mutations/RemoveReflectionMutation'
import UngroupReflectionMutation from '../../mutations/UngroupReflectionMutation'
import UpdateReflectionContentMutation from '../../mutations/UpdateReflectionContentMutation'
import {isEqualWhenSerialized} from '../../shared/isEqualWhenSerialized'
import {Breakpoint} from '../../types/constEnums'
import {cn} from '../../ui/cn'
import isPhaseComplete from '../../utils/meetings/isPhaseComplete'
import isTempId from '../../utils/relay/isTempId'
import DraggedReflectionIdContext from '../DraggedReflectionIdContext'
import type {OpenSpotlight} from '../GroupingKanbanColumn'
import StyledError from '../StyledError'
import {TipTapEditor} from '../TipTapEditor/TipTapEditor'
import ColorBadge from './ColorBadge'
import DeleteReflectionButton from './DeleteReflectionButton'
import ReactjiSection from './ReactjiSection'
import ReflectionCardAuthor from './ReflectionCardAuthor'
import ReflectionCardRoot from './ReflectionCardRoot'
import SpotlightButton from './SpotlightButton'
import SubmitReflectionButton from './SubmitReflectionButton'
import UngroupButton from './UngroupButton'

const EMBEDDED_LINE_CLAMP: Record<number, string> = {
  3: '[[data-embedded]_&_.ProseMirror]:line-clamp-3',
  4: '[[data-embedded]_&_.ProseMirror]:line-clamp-4',
  5: '[[data-embedded]_&_.ProseMirror]:line-clamp-5'
}

// An empty float holds the votes' place on the first line, so the rest of the text wraps under them.
// An image goes below them instead, since it would shrink to fit beside them
const VOTES_ROOM_CLASS =
  "[&_.ProseMirror]:before:float-right [&_.ProseMirror]:before:h-5 [&_.ProseMirror]:before:w-(--votes-room) [&_.ProseMirror]:before:content-[''] [&_.node-imageBlock]:clear-both [&_.node-imageBlock:first-child]:pt-1"

interface Props {
  hasGroupCardColor?: boolean
  isClipped?: boolean
  isEmbedded?: boolean
  /** The group's votes sit in this card's top right corner */
  hasVotes?: boolean
  lineBudget?: number
  reflectionRef: ReflectionCard_reflection$key
  meetingRef: ReflectionCard_meeting$key
  openSpotlight?: OpenSpotlight
  stackCount?: number
  groupSize?: number
  isExpanded?: boolean
  showReactji?: boolean
  showDragHintAnimation?: boolean
}

const getReadOnly = (
  reflection: {
    id: string
    isViewerCreator: boolean | null | undefined
    isEditing: boolean | null | undefined
  },
  phaseType: NewMeetingPhaseTypeEnum,
  stackCount: number | undefined,
  phases: any | null,
  isSpotlightSource: boolean
) => {
  const {isViewerCreator, isEditing, id} = reflection
  if (isSpotlightSource) return true
  if (phases && isPhaseComplete('group', phases)) return true
  if (!isViewerCreator || isTempId(id)) return true
  if (phaseType === 'reflect') return stackCount ? stackCount > 1 : false
  if (phaseType === 'group' && isEditing) return false
  return true
}

const ReflectionCard = (props: Props) => {
  const {
    meetingRef,
    reflectionRef,
    hasGroupCardColor,
    isClipped,
    isEmbedded,
    hasVotes,
    lineBudget,
    openSpotlight,
    stackCount,
    groupSize,
    isExpanded,
    showReactji,
    showDragHintAnimation
  } = props
  const reflection = useFragment(
    graphql`
      fragment ReflectionCard_reflection on RetroReflection {
        ...ColorBadge_reflection
        isViewerCreator
        id
        isEditing
        meetingId
        reflectionGroupId
        promptId
        content
        reactjis {
          ...ReactjiSection_reactjis
          id
          isViewerReactji
        }
        sortOrder
        creator {
          preferredName
        }
      }
    `,
    reflectionRef
  )
  const meeting = useFragment(
    graphql`
      fragment ReflectionCard_meeting on RetrospectiveMeeting {
        id
        localPhase {
          phaseType
        }
        localStage {
          isComplete
        }
        phases {
          phaseType
          stages {
            id
            isComplete
          }
        }
        spotlightGroup {
          id
        }
        disableAnonymity
        spotlightSearchQuery
        teamId
      }
    `,
    meetingRef
  )

  const {
    id: reflectionId,
    content,
    promptId,
    isViewerCreator,
    meetingId,
    reactjis,
    reflectionGroupId,
    creator,
    isEditing
  } = reflection
  const {
    localPhase,
    localStage,
    spotlightGroup,
    phases,
    disableAnonymity,
    spotlightSearchQuery,
    teamId
  } = meeting
  const {phaseType} = localPhase
  const {isComplete} = localStage
  const spotlightGroupId = spotlightGroup?.id
  const isSpotlightSource = reflectionGroupId === spotlightGroupId
  const isSpotlightOpen = !!spotlightGroupId
  const atmosphere = useAtmosphere()
  const reflectionDivRef = useRef<HTMLDivElement>(null)
  const {onCompleted, submitting, submitMutation, error, onError} = useMutationProps({
    errorDisplay: 'inline'
  })
  const readOnly = getReadOnly(
    reflection,
    phaseType as NewMeetingPhaseTypeEnum,
    stackCount,
    phases,
    isSpotlightSource
  )

  const handleModEnter = useEventCallback(() => {
    if (readOnly) return
    handleContentUpdate()
    updateIsEditing(false)
    EditReflectionMutation(atmosphere, {
      isEditing: false,
      meetingId,
      promptId
    })
  })

  const {editor} = useTipTapReflectionEditor(content, {
    atmosphere,
    teamId,
    readOnly: !!readOnly,
    onModEnter: handleModEnter
  })
  const [isHovering, setIsHovering] = useState(false)
  const draggedReflectionId = useContext(DraggedReflectionIdContext)
  const isDesktop = useBreakpoint(Breakpoint.SIDEBAR_LEFT)
  const handleEditorFocus = () => {
    if (isTempId(reflectionId) || readOnly) return
    if (isEditing) {
      return
    }
    updateIsEditing(true)
    EditReflectionMutation(atmosphere, {
      isEditing: true,
      meetingId,
      promptId
    })
  }

  const updateIsEditing = (isEditing: boolean) => {
    commitLocalUpdate(atmosphere, (store) => {
      store.get(reflectionId)?.setValue(isEditing, 'isEditing')
    })
  }

  useEffect(() => {
    if (isViewerCreator && editor?.isEmpty) {
      updateIsEditing(true)
    }
    return () => updateIsEditing(false)
  }, [])

  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    editor.commands.setSearchTerm(spotlightSearchQuery || '')
  }, [spotlightSearchQuery])

  const handleContentUpdate = () => {
    if (!editor) return
    if (editor.isEmpty) {
      submitMutation()
      RemoveReflectionMutation(atmosphere, {reflectionId}, {meetingId, onError, onCompleted})
      return
    }
    const nextContentJSON = editor.getJSON()
    if (isEqualWhenSerialized(nextContentJSON, JSON.parse(content))) return
    const contentStr = JSON.stringify(nextContentJSON)
    if (contentStr.length > 2000) {
      onError(new Error('Reflection is too long'))
      return
    }
    submitMutation()
    UpdateReflectionContentMutation(
      atmosphere,
      {content: contentStr, reflectionId},
      {onError, onCompleted}
    )
  }

  const contentChanged = useMemo(() => {
    if (!editor) return false
    return !isEqualWhenSerialized(editor.getJSON(), JSON.parse(content))
  }, [content, editor?.getJSON()])

  const isFirstEdit = useMemo(() => {
    if (!editor || !isEditing) return false
    const node = ProseMirrorNode.fromJSON(editor.schema, JSON.parse(content))
    return isNodeEmpty(node)
  }, [editor, isEditing, content])

  const handleEditorBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    if (isTempId(reflectionId) || readOnly) return
    // Creating a reflection in the group phase is different than in reflect phase. We're creating an empty reflection and start editing it.
    // For the user however we want to have a consistent behaviour with the reflect phase. This means when they blur without editing, we don't want to submit the reflection.
    if (isFirstEdit && editor?.isEmpty) return
    const newFocusedElement = e.relatedTarget as Node
    // don't trigger a blur if a button inside the element is clicked
    if (e.currentTarget.contains(newFocusedElement)) return
    const isClickInModal = !(
      newFocusedElement === null || document.getElementById('root')?.contains(newFocusedElement)
    )
    // If they clicked in a modal, then ignore the blur event, we'll refocus the editor after the modal closes
    if (isClickInModal) {
      return
    }

    handleContentUpdate()
    updateIsEditing(false)
    EditReflectionMutation(atmosphere, {
      isEditing: false,
      meetingId,
      promptId
    })
  }

  const onToggleReactji = (emojiId: string) => {
    if (submitting) return
    const isRemove = !!reactjis.find((reactji) => {
      return reactji.isViewerReactji && reactji.id.split(':')[1] === emojiId
    })
    submitMutation()
    AddReactjiToReactableMutation(
      atmosphere,
      {
        reactableId: reflectionId,
        reactableType: 'REFLECTION',
        isRemove,
        reactji: emojiId,
        meetingId
      },
      {onCompleted, onError}
    )
  }

  const clearError = () => {
    onCompleted()
  }

  const handleClickSpotlight = (e: MouseEvent) => {
    e.stopPropagation()
    if (openSpotlight && reflectionDivRef.current) {
      openSpotlight(reflectionId, reflectionDivRef)
    }
  }

  const preventPrematureBlur = (e: MouseEvent<HTMLElement>) => {
    e.preventDefault()
  }

  const handleDelete = () => {
    if (readOnly || submitting) return
    submitMutation()
    RemoveReflectionMutation(atmosphere, {reflectionId}, {meetingId, onError, onCompleted})
  }

  const handleClickUngroup = (e: MouseEvent) => {
    e.stopPropagation()
    if (isExpanded) {
      UngroupReflectionMutation(atmosphere, {reflectionId}, {onError, onCompleted})
    } else {
      UngroupReflectionMutation(atmosphere, {reflectionGroupId}, {onError, onCompleted})
    }
  }

  const enableSpotlight =
    phaseType === 'group' && !isSpotlightOpen && !isComplete && !isDemoRoute() && !isEditing
  const showActions = !isDesktop || (isHovering && !draggedReflectionId)
  const showSpotlight = enableSpotlight && showActions
  const enableUngroup = phaseType === 'group' && !isComplete && !isEditing && (groupSize ?? 0) > 1
  const showUngroupButton = enableUngroup && showActions
  const showEditButton = !readOnly && isFirstEdit

  const scrollRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scrollRef.current
    if (el) {
      el.scrollTop = isClipped ? el.scrollHeight : 0
    }
  }, [isClipped])
  // Text that scrolls would slide under the votes, so it starts below them
  const isTextBelowVotes = useHasOverflowed(scrollRef, !!hasVotes && !!editor)
  if (!editor) return null

  return (
    <ReflectionCardRoot
      hasGroupCardColor={hasGroupCardColor}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      showDragHintAnimation={showDragHintAnimation}
      ref={reflectionDivRef}
      data-embedded={isEmbedded || undefined}
      className={cn('py-2', isClipped && !hasGroupCardColor && 'bg-surface-raised')}
      onFocus={handleEditorFocus}
      onBlur={handleEditorBlur}
    >
      <ColorBadge phaseType={phaseType as NewMeetingPhaseTypeEnum} reflection={reflection} />
      <div
        ref={scrollRef}
        className={cn(
          'relative w-full overflow-auto text-fg-primary text-sm leading-5',
          isTextBelowVotes && 'mt-6'
        )}
      >
        <TipTapEditor
          className={cn(
            'issue-chips issue-chips-wrap flex min-h-6 w-full px-4',
            phaseType === 'discuss' ? undefined : isClipped ? 'max-h-6' : 'max-h-41',
            !isEditing && lineBudget && EMBEDDED_LINE_CLAMP[lineBudget],
            hasVotes && !isTextBelowVotes && VOTES_ROOM_CLASS,
            readOnly ? (phaseType === 'discuss' ? 'select-text' : 'select-none') : undefined
          )}
          editor={editor}
        />
      </div>
      <div
        className={cn('flex flex-row-reverse items-center justify-between pr-2 pl-4', {
          'h-0': !showEditButton && !disableAnonymity
        })}
      >
        <div
          className={cn('flex items-center gap-1', {
            hidden: !showEditButton
          })}
        >
          <SubmitReflectionButton
            onClick={handleContentUpdate}
            disabled={readOnly || !contentChanged || submitting}
          />
        </div>
        {disableAnonymity && <ReflectionCardAuthor>{creator?.preferredName}</ReflectionCardAuthor>}
      </div>
      {showReactji && (
        <ReactjiSection className='pt-2 pr-2 pl-4' reactjis={reactjis} onToggle={onToggleReactji} />
      )}
      {error && <StyledError onClick={clearError}>{error.message}</StyledError>}
      {!readOnly && (
        <DeleteReflectionButton onMouseDown={preventPrematureBlur} onClick={handleDelete} />
      )}
      <UngroupButton
        onClick={handleClickUngroup}
        showUngroupButton={showUngroupButton}
        label={isExpanded ? 'Remove from group' : 'Ungroup all'}
      />
      <SpotlightButton onClick={handleClickSpotlight} showSpotlight={showSpotlight} />
    </ReflectionCardRoot>
  )
}

export default ReflectionCard
