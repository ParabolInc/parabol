import relativeDate from '../../../utils/date/relativeDate'
import type {NotificationContent} from '../content/NotificationContent'
import NotificationAvatar from '../NotificationAvatar'

interface Props {
  content: NotificationContent
  createdAt: string
  now: number
}

const NotificationPaneHeader = ({content, createdAt, now}: Props) => {
  const {avatar, message, place} = content
  const time = relativeDate(createdAt, {now: new Date(now)})
  return (
    <div className='flex items-start gap-4'>
      <NotificationAvatar source={avatar} className='size-10' />
      <div className='min-w-0 flex-1'>
        <h2 className='m-0 font-normal text-fg-primary text-lg leading-6'>{message}</h2>
        <p className='mt-0.5 mb-0 text-fg-secondary text-sm'>
          {place ? `${place} · ${time}` : time}
        </p>
      </div>
    </div>
  )
}

export default NotificationPaneHeader
