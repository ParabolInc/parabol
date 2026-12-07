import {useNavigate} from '@tanstack/react-router'
import type {Editor} from '@tiptap/core'
import type {RefObject} from 'react'
import type {TeamPromptSharedResponseCard_stage$key} from '../../../__generated__/TeamPromptSharedResponseCard_stage.graphql'
import TeamPromptSharedResponseCard from '../../../components/TeamPrompt/structured/TeamPromptSharedResponseCard'
import useRefreshInterval from '../../../hooks/useRefreshInterval'
import Info from '../../../ui/icons/Info'
import {MIN} from '../../../utils/date/relativeDate'
import NotificationPaneNote from './NotificationPaneNote'
import NotificationPaneSection from './NotificationPaneSection'

interface Props {
  stage: TeamPromptSharedResponseCard_stage$key | null
  isShared: boolean
  prompts: readonly {id: string; question: string; groupColor: string}[]
  label: string
  title?: string
  editorRef: RefObject<Editor | null>
  discussionHref: string
}

const NotificationResponseCard = (props: Props) => {
  const {stage, isShared, prompts, label, title, editorRef, discussionHref} = props
  useRefreshInterval(MIN)
  const navigate = useNavigate()
  if (!stage || !isShared) {
    return (
      <NotificationPaneNote icon={Info} className='mt-6'>
        This answer is no longer shared
      </NotificationPaneNote>
    )
  }
  const onReply = () => {
    const editor = editorRef.current
    if (editor && !editor.isDestroyed) editor.commands.focus('end')
    else navigate({href: discussionHref})
  }
  return (
    <NotificationPaneSection label={label}>
      <TeamPromptSharedResponseCard
        stageRef={stage}
        prompts={prompts}
        isSelected={false}
        title={title}
        onReply={onReply}
      />
    </NotificationPaneSection>
  )
}

export default NotificationResponseCard
