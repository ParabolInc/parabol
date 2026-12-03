import EmptyStateIllustration from './EmptyStateIllustration'

interface Props {
  isReadOnly?: boolean
  allowTasks: boolean
}

const getMessage = (allowTasks: boolean, isReadOnly: boolean) => {
  if (isReadOnly) {
    return allowTasks ? 'No comments or tasks were added here' : 'No comments were added here'
  }
  return allowTasks
    ? 'Start the conversation or add takeaway task cards to capture next steps.'
    : 'Start the conversation to capture next steps.'
}

const DiscussionThreadListEmptyState = (props: Props) => {
  const {isReadOnly, allowTasks} = props
  const message = getMessage(allowTasks, !!isReadOnly)

  return (
    <div className='m-auto flex min-h-0 flex-col px-6 py-3'>
      <EmptyStateIllustration />
      <div className='text-center text-fg-secondary text-sm leading-5'>{message}</div>
    </div>
  )
}

export default DiscussionThreadListEmptyState
