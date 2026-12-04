import EmptyState from '../../components/EmptyState'

const NotificationsPickPrompt = () => (
  <EmptyState className='items-center text-center'>
    <p className='m-0 max-w-80 text-fg-secondary text-sm leading-5'>
      Pick a notification on the left to see it here.
    </p>
  </EmptyState>
)

export default NotificationsPickPrompt
