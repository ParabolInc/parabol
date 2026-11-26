import graphql from 'babel-plugin-relay/macro'
import type * as React from 'react'
import {useEffect, useLayoutEffect, useRef, useState} from 'react'
import {commitLocalUpdate, useFragment} from 'react-relay'
import type {ReflectionGroupTitleEditor_meeting$key} from '../../__generated__/ReflectionGroupTitleEditor_meeting.graphql'
import type {ReflectionGroupTitleEditor_reflectionGroup$key} from '../../__generated__/ReflectionGroupTitleEditor_reflectionGroup.graphql'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import useTypedText from '../../hooks/useTypedText'
import UpdateReflectionGroupTitleMutation from '../../mutations/UpdateReflectionGroupTitleMutation'
import {cn} from '../../ui/cn'
import {RETRO_TOPIC_LABEL} from '../../utils/constants'
import StyledError from '../StyledError'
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
  const textAreaRef = useRef<HTMLTextAreaElement>(null)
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

  useLayoutEffect(() => {
    const textAreaEl = textAreaRef.current
    if (!textAreaEl) return
    textAreaEl.style.height = 'auto'
    textAreaEl.style.height = `${textAreaEl.scrollHeight}px`
  }, [isEditing, title])

  const setLocalTitle = (nextTitle: string | null) => {
    commitLocalUpdate(atmosphere, (store) => {
      store.get(reflectionGroupId)?.setValue(nextTitle, 'title')
    })
  }

  const startEditing = (e: React.MouseEvent) => {
    e.stopPropagation()
    initialTitleRef.current = title
    setIsEditing(true)
    requestAnimationFrame(() => {
      textAreaRef.current?.focus()
      textAreaRef.current?.select()
    })
  }

  const onChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const nextTitle = e.target.value.replace(/\n/g, ' ')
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

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      const initialTitle = initialTitleRef.current ?? null
      setLocalTitle(initialTitle)
      setTypedTitle(initialTitle ?? '')
      setIsEditing(false)
      return
    }
    if (e.key !== 'Enter' || e.shiftKey) return
    e.preventDefault()
    textAreaRef.current?.blur()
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
          <textarea
            ref={textAreaRef}
            aria-label={RETRO_TOPIC_LABEL}
            className={cn(
              textClass,
              '-mx-1 m-0 block w-[calc(100%+8px)] resize-none overflow-hidden rounded-sm border-0 bg-transparent px-1 py-0 outline-none ring-2 ring-accent'
            )}
            maxLength={200}
            onBlur={submit}
            onChange={onChange}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={onKeyDown}
            placeholder={RETRO_TOPIC_LABEL}
            rows={1}
            value={title || ''}
          />
        ) : readOnly || isPending ? (
          <div className={textClass}>{titleText}</div>
        ) : (
          <button
            type='button'
            onClick={startEditing}
            className={cn(
              textClass,
              '-mx-1 block w-[calc(100%+8px)] cursor-text rounded-sm border-0 bg-transparent px-1 text-left',
              isExpanded ? 'hover:bg-white/10' : 'hover:bg-surface-hover'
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
