import graphql from 'babel-plugin-relay/macro'
import type * as React from 'react'
import {useEffect, useRef, useState} from 'react'
import {commitLocalUpdate, useFragment} from 'react-relay'
import type {ReflectionGroupTitleEditor_meeting$key} from '../../__generated__/ReflectionGroupTitleEditor_meeting.graphql'
import type {ReflectionGroupTitleEditor_reflectionGroup$key} from '../../__generated__/ReflectionGroupTitleEditor_reflectionGroup.graphql'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import useTypedText from '../../hooks/useTypedText'
import UpdateReflectionGroupTitleMutation from '../../mutations/UpdateReflectionGroupTitleMutation'
import {cn} from '../../ui/cn'
import StyledError from '../StyledError'
import ReflectionGroupTitleInput from './ReflectionGroupTitleInput'
import ReflectionGroupTitleText from './ReflectionGroupTitleText'

const TITLE_LINE_HEIGHT = 20

interface Props {
  isExpanded: boolean
  isPending?: boolean
  reflectionGroup: ReflectionGroupTitleEditor_reflectionGroup$key
  readOnly: boolean
  meeting: ReflectionGroupTitleEditor_meeting$key
  onLineCountChange?: (lineCount: number) => void
}

const getValidationError = (
  title: string | null,
  reflectionGroups: readonly {id: string; title: string | null | undefined}[],
  reflectionGroupId: string
) => {
  if (!title || title.length < 1) {
    return 'Enter a title'
  }
  const usedTitles = reflectionGroups
    .filter((group) => group.id !== reflectionGroupId)
    .map((group) => group.title)
  if (usedTitles.includes(title)) {
    return 'You already used that name'
  }
  return undefined
}

const ReflectionGroupTitleEditor = (props: Props) => {
  const atmosphere = useAtmosphere()
  const {submitMutation, submitting, onCompleted, onError, error} = useMutationProps({
    errorDisplay: 'inline'
  })
  const {
    meeting: meetingRef,
    reflectionGroup: reflectionGroupRef,
    isExpanded,
    isPending = false,
    readOnly,
    onLineCountChange
  } = props
  const reflectionGroup = useFragment(
    graphql`
      fragment ReflectionGroupTitleEditor_reflectionGroup on RetroReflectionGroup {
        id
        title
      }
    `,
    reflectionGroupRef
  )
  const meeting = useFragment(
    graphql`
      fragment ReflectionGroupTitleEditor_meeting on RetrospectiveMeeting {
        reflectionGroups {
          id
          title
        }
      }
    `,
    meetingRef
  )
  const {reflectionGroups} = meeting
  const {id: reflectionGroupId, title} = reflectionGroup
  const dirtyRef = useRef(false)
  const initialTitleRef = useRef(title)
  const measuredRef = useRef<HTMLDivElement>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [typedTitle, setTypedTitle] = useTypedText(title ?? '', {
    initialText: isPending ? '' : (title ?? ''),
    isHeld: isPending,
    isInstant: isEditing
  })

  useEffect(() => {
    const measuredEl = measuredRef.current
    if (!measuredEl || !onLineCountChange) return
    const observer = new ResizeObserver(() => {
      onLineCountChange(Math.max(1, Math.round(measuredEl.clientHeight / TITLE_LINE_HEIGHT)))
    })
    observer.observe(measuredEl)
    return () => observer.disconnect()
  }, [onLineCountChange])

  const setLocalTitle = (nextTitle: string | null) => {
    commitLocalUpdate(atmosphere, (store) => {
      store.get(reflectionGroupId)?.setValue(nextTitle, 'title')
    })
  }

  const startEditing = (e: React.MouseEvent) => {
    e.stopPropagation()
    initialTitleRef.current = title
    setIsEditing(true)
  }

  const onChange = (nextTitle: string) => {
    setLocalTitle(nextTitle)
    if (!dirtyRef.current) return
    const validationError = getValidationError(
      nextTitle.trim(),
      reflectionGroups,
      reflectionGroupId
    )
    if (!validationError) {
      if (error) onCompleted()
    } else {
      onError(new Error(validationError))
    }
  }

  const submit = () => {
    setIsEditing(false)
    if (submitting || title === initialTitleRef.current || !title) return
    initialTitleRef.current = title
    dirtyRef.current = true
    const normalizedTitle = title.trim()
    const validationError = getValidationError(normalizedTitle, reflectionGroups, reflectionGroupId)
    if (validationError) {
      onError(new Error(validationError))
      return
    }
    submitMutation()
    UpdateReflectionGroupTitleMutation(
      atmosphere,
      {title: normalizedTitle, reflectionGroupId},
      {onError, onCompleted}
    )
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    // Enter and Escape belong to the IME while it's composing
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Escape') {
      e.preventDefault()
      const initialTitle = initialTitleRef.current ?? null
      setLocalTitle(initialTitle)
      setTypedTitle(initialTitle ?? '')
      setIsEditing(false)
      return
    }
    if (e.key !== 'Enter') return
    e.preventDefault()
    e.currentTarget.blur()
  }

  const textClass = cn(
    'font-sans font-semibold text-[15px] leading-5',
    isExpanded ? 'text-white' : 'text-fg-primary'
  )
  const titleText = (
    <ReflectionGroupTitleText
      isExpanded={isExpanded}
      isPending={isPending}
      title={title ?? ''}
      typedTitle={typedTitle}
    />
  )
  return (
    <div className='flex min-w-0 flex-1 flex-col'>
      <div ref={measuredRef} className='min-h-5 min-w-0'>
        {isEditing ? (
          <ReflectionGroupTitleInput
            className={textClass}
            title={title ?? ''}
            onBlur={submit}
            onChange={onChange}
            onKeyDown={onKeyDown}
          />
        ) : readOnly || isPending ? (
          <div className={textClass}>{titleText}</div>
        ) : (
          <button
            type='button'
            onClick={startEditing}
            className={cn(
              textClass,
              '-mx-1 block w-[calc(100%+8px)] cursor-text rounded-sm border-0 bg-transparent px-1 text-left'
            )}
          >
            {titleText}
          </button>
        )}
      </div>
      {error && <StyledError>{error.message}</StyledError>}
    </div>
  )
}

export default ReflectionGroupTitleEditor
