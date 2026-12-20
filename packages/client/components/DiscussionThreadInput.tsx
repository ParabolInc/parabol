import type {Editor} from '@tiptap/core'
import graphql from 'babel-plugin-relay/macro'
import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState
} from 'react'
import {commitLocalUpdate, useFragment} from 'react-relay'
import type {DiscussionThreadInput_discussion$key} from '~/__generated__/DiscussionThreadInput_discussion.graphql'
import type {DiscussionThreadInput_viewer$key} from '~/__generated__/DiscussionThreadInput_viewer.graphql'
import useAtmosphere from '~/hooks/useAtmosphere'
import {snackOnError} from '~/mutations/handlers/snackOnError'
import useAddCommentMutation from '~/mutations/useAddCommentMutation'
import {SORT_STEP} from '~/utils/constants'
import type {PollDraftValues} from '~/utils/polls/getPollDraftError'
import getPollSuggestDisabledReason from '~/utils/polls/getPollSuggestDisabledReason'
import useClickAway from '../hooks/useClickAway'
import useCreateDiscussionTask from '../hooks/useCreateDiscussionTask'
import useDiscussionComposerTab, {
  type PollDraftState,
  type TaskDraft
} from '../hooks/useDiscussionComposerTab'
import useEventCallback from '../hooks/useEventCallback'
import useInitialLocalState from '../hooks/useInitialLocalState'
import usePollComposerShown from '../hooks/usePollComposerShown'
import usePollSuggestion from '../hooks/usePollSuggestion'
import {useTipTapCommentEditor} from '../hooks/useTipTapCommentEditor'
import {useTipTapTypingStatus} from '../hooks/useTipTapTypingStatus'
import {plaintextToTipTap} from '../shared/tiptap/plaintextToTipTap'
import anonymousAvatar from '../styles/theme/images/anonymous-avatar.svg'
import {cn} from '../ui/cn'
import AddTaskButton from './AddTaskButton'
import Avatar from './Avatar/Avatar'
import DiscussionComposerTabs from './DiscussionComposerTabs'
import DiscussionTaskDraft from './DiscussionTaskDraft'
import type {DiscussionThreadables} from './DiscussionThreadList'
import PollDraft from './Poll/PollDraft'
import PollSuggestButton from './Poll/PollSuggestButton'
import SendCommentButton from './SendCommentButton'
import {TipTapEditor} from './TipTapEditor/TipTapEditor'

const makeReplyTo = ({id, preferredName}: {id: string; preferredName: string}) => ({
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        {
          type: 'mention',
          attrs: {
            id,
            label: preferredName
          }
        },
        {
          text: ' ',
          type: 'text'
        }
      ]
    }
  ]
})

interface Props {
  allowedThreadables: DiscussionThreadables[]
  getMaxSortOrder: () => number
  discussion: DiscussionThreadInput_discussion$key
  viewer: DiscussionThreadInput_viewer$key
  isReply?: boolean
  isDisabled?: boolean
  // false where the discussion changes as a side effect of navigating the meeting rather than
  // because the viewer went looking for the thread, e.g. team health advancing to the next question
  autoFocus?: boolean
  shouldScrollIntoView?: boolean
  replyTarget?: ReplyTarget | null
  editorRef?: RefObject<Editor | null>
  taskDraft?: TaskDraft | null
  onTaskDraftChange?: Dispatch<SetStateAction<TaskDraft | null>>
  pollDraft?: PollDraftState | null
  onPollDraftChange?: Dispatch<SetStateAction<PollDraftState | null>>
  onPollDraftOpen?: (draft: PollDraftValues) => void
}

export interface ReplyTarget {
  readonly id: string
  readonly threadParentId: string | null | undefined
  readonly createdByUser: {readonly id: string; readonly preferredName: string} | null | undefined
}

const DiscussionThreadInput = (props: Props) => {
  const {
    allowedThreadables,
    getMaxSortOrder,
    discussion: discussionRef,
    viewer: viewerRef,
    autoFocus = true,
    shouldScrollIntoView = true,
    replyTarget,
    editorRef
  } = props
  const viewer = useFragment(
    graphql`
      fragment DiscussionThreadInput_viewer on User {
        id
        picture
        preferredName
      }
    `,
    viewerRef
  )
  const discussion = useFragment(
    graphql`
      fragment DiscussionThreadInput_discussion on Discussion {
        id
        meetingId
        isAnonymousComment
        editingTaskId
        team {
          id
          organization {
            useAI
          }
        }
        replyingTo {
          id
          createdByUser {
            id
            preferredName
          }
          threadParentId
        }
      }
    `,
    discussionRef
  )
  const {picture} = viewer
  const isReply = !!props.isReply
  const isDisabled = !!props.isDisabled
  const {
    id: discussionId,
    editingTaskId,
    meetingId,
    isAnonymousComment,
    team,
    replyingTo
  } = discussion
  const {id: teamId, organization} = team
  const activeReplyTarget = replyTarget === undefined ? replyingTo : replyTarget
  const atmosphere = useAtmosphere()
  const clearReplyingTo = useEventCallback((onlyIfReplyingToId?: string) => {
    if (!isReply) return
    commitLocalUpdate(atmosphere, (store) => {
      const discussionRecord = store.get(discussionId)
      if (!discussionRecord) return
      const replyingToId = discussionRecord.getLinkedRecord('replyingTo')?.getDataID()
      if (onlyIfReplyingToId && replyingToId !== onlyIfReplyingToId) return
      discussionRecord.setValue(null, 'replyingTo')
    })
  })
  const {viewerId} = atmosphere
  const [initialContent] = useState(() => {
    return activeReplyTarget?.createdByUser && activeReplyTarget.createdByUser.id !== viewerId
      ? JSON.stringify(makeReplyTo(activeReplyTarget.createdByUser))
      : JSON.stringify(plaintextToTipTap(''))
  })

  const allowTasks = allowedThreadables.includes('task')
  const allowComments = allowedThreadables.includes('comment')
  const onSubmit = useEventCallback(() => {
    if (!allowComments || submitting || !editor || editor.isEmpty) return
    addComment(JSON.stringify(editor.getJSON()))
  })
  const {editor} = useTipTapCommentEditor(initialContent, {
    readOnly: !allowComments,
    atmosphere,
    teamId,
    placeholder: isAnonymousComment ? 'Comment anonymously' : 'Comment publicly',
    onEnter: onSubmit,
    onEscape: clearReplyingTo
  })

  useTipTapTypingStatus(editor, discussionId, isAnonymousComment)
  const isSendingRef = useRef(false)
  useEffect(() => {
    const replyingToId = replyingTo?.id
    if (!isReply || !editor || !replyingToId) return
    // a reply composer that goes away while its reply sends, as when the topic changes, takes its target with it
    editor.on('destroy', () => {
      if (isSendingRef.current && editor.isEmpty) clearReplyingTo(replyingToId)
    })
  }, [editor])
  const [commitAddComment, submitting] = useAddCommentMutation()

  useInitialLocalState(discussionId, 'isAnonymousComment', false)

  const toggleAnonymous = () => {
    commitLocalUpdate(atmosphere, (store) => {
      const discussion = store.get(discussionId)
      if (!discussion) return
      discussion.setValue(!discussion.getValue('isAnonymousComment'), 'isAnonymousComment')
    })
    editor?.commands.focus('end')
  }

  const commentSubmitState = !allowComments || editor?.isEmpty ? 'idle' : 'typing'

  const addComment = (rawContent: string) => {
    isSendingRef.current = true
    const threadParentId = activeReplyTarget?.threadParentId ?? activeReplyTarget?.id
    const comment = {
      content: rawContent,
      isAnonymous: isAnonymousComment,
      discussionId,
      threadParentId,
      threadSortOrder: getMaxSortOrder() + SORT_STEP
    }
    const showError = snackOnError(atmosphere)
    commitAddComment({
      variables: {comment},
      onError: (error) => {
        isSendingRef.current = false
        showError(error)
        if (editor && !editor.isDestroyed && editor.isEmpty) {
          // without an update event, so teammates don't see the viewer start typing again
          editor.commands.setContent(JSON.parse(rawContent), {emitUpdate: false})
        }
      },
      onCompleted: (_response, errors) => {
        isSendingRef.current = false
        const error = errors?.[0]
        if (error) showError(error)
        if (editor && !editor.isDestroyed && editor.isEmpty) clearReplyingTo()
      }
    })
    editor?.commands.clearOnSubmit()
    editor?.commands.focus('end')
  }
  const [createDiscussionTask] = useCreateDiscussionTask(discussionId, meetingId, teamId)
  const addTask = (content?: string, userId = viewerId) => {
    createDiscussionTask({
      content,
      userId,
      threadParentId: activeReplyTarget?.threadParentId ?? activeReplyTarget?.id,
      threadSortOrder: getMaxSortOrder() + SORT_STEP
    })
  }
  const {taskDraft, onTaskDraftChange: setTaskDraft} = props
  const {pollDraft, onPollDraftChange: setPollDraft, onPollDraftOpen: openPollDraft} = props
  const hasTabs = allowTasks && !isReply && !!setTaskDraft
  const isPollComposerShown = usePollComposerShown(allowedThreadables)
  const isPollShown = hasTabs && isPollComposerShown && !!setPollDraft && !!openPollDraft
  const composerTab = useDiscussionComposerTab({
    discussionId,
    isPollShown,
    taskDraft,
    setTaskDraft,
    pollDraft,
    setPollDraft,
    openPollDraft,
    focusComment: () => editor?.commands.focus('end')
  })
  const {activeTab, hasTaskDraft, pollDraftValues, editedPollId, changeTab} = composerTab
  const {closeTaskDraft, closePollDraft, changePollDraft, suggestPollDraft} = composerTab
  const [suggestPoll, isSuggesting] = usePollSuggestion(discussionId, suggestPollDraft)
  const createTask = (content: string, userId: string) => {
    addTask(content, userId)
    closeTaskDraft()
  }

  const isActionsContainerVisible = allowTasks && isReply
  const isActionsContainerDisabled = !!editingTaskId
  const avatar = isAnonymousComment ? anonymousAvatar : picture
  const inputBottomRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const {left, right} = container.getBoundingClientRect()
    if (right <= 0 || left >= window.innerWidth) return
    if (shouldScrollIntoView) {
      container.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      })
    }
    if (autoFocus) editor?.commands.focus('end')
  }, [discussionId, editor, autoFocus, shouldScrollIntoView])
  useEffect(() => {
    if (editorRef) editorRef.current = editor ?? null
  }, [editor, editorRef])
  const containerRef = useRef<HTMLDivElement>(null)
  useClickAway(containerRef, () => clearReplyingTo())
  if (!editor) return null
  return (
    <div
      className='data-[reply=true]:-ml-3 z-0 flex flex-col border border-hairline-field bg-surface-input shadow-discussion-input data-disabled:pointer-events-none data-[reply=true]:mt-2 data-[reply=true]:rounded-t data-disabled:opacity-50 data-[reply=true]:shadow-discussion-thread'
      data-disabled={isDisabled ? '' : undefined}
      data-reply={isReply}
      ref={containerRef}
    >
      {hasTabs && (
        <DiscussionComposerTabs
          activeTab={activeTab}
          isTaskDisabled={isActionsContainerDisabled}
          isPollDisabled={isActionsContainerDisabled}
          isPollShown={isPollShown}
          onChange={changeTab}
        />
      )}
      <div
        role={hasTabs ? 'tabpanel' : undefined}
        aria-label={hasTabs ? 'Comment' : undefined}
        className={cn('flex items-center justify-center p-1', activeTab !== 'comment' && 'hidden')}
      >
        <Avatar picture={avatar} onClick={toggleAnonymous} className='m-2 h-8 w-8 transition-all' />
        <TipTapEditor className='flex max-h-80 grow overflow-auto leading-4' editor={editor} />
        <SendCommentButton commentSubmitState={commentSubmitState} onSubmit={onSubmit} />
      </div>
      {hasTabs && hasTaskDraft && (
        <DiscussionTaskDraft
          isOpen={activeTab === 'task'}
          viewer={viewer}
          teamId={teamId}
          onCancel={closeTaskDraft}
          onCreate={createTask}
        />
      )}
      {activeTab === 'poll' && pollDraftValues && (
        <PollDraft
          key={editedPollId}
          discussionId={discussionId}
          editedPollId={editedPollId}
          draft={pollDraftValues}
          onChange={changePollDraft}
          onClose={closePollDraft}
          suggestSlot={
            <PollSuggestButton
              useAI={organization.useAI}
              isSuggesting={isSuggesting}
              onSuggest={suggestPoll}
            />
          }
          canSuggest={!getPollSuggestDisabledReason(organization.useAI)}
          getMaxSortOrder={getMaxSortOrder}
        />
      )}
      {isActionsContainerVisible && (
        <div className='flex items-center justify-center border-t-[1px] border-t-hairline border-solid py-1'>
          <AddTaskButton onClick={() => addTask()} disabled={isActionsContainerDisabled} />
        </div>
      )}
      <div ref={inputBottomRef}></div>
    </div>
  )
}

export default DiscussionThreadInput
