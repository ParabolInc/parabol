import relativeDate from '../../../utils/date/relativeDate'
import type {NotificationContent} from '../content/NotificationContent'
import NotificationAvatar from '../NotificationAvatar'
import PaneHeaderFrame from './PaneHeaderFrame'

interface Props {
  content: NotificationContent
  createdAt: string
  now: number
}

const NotificationPaneHeader = ({content, createdAt, now}: Props) => {
  const {avatar, message, place} = content
  const time = relativeDate(createdAt, {now: new Date(now)})
  return (
    <PaneHeaderFrame
      leading={<NotificationAvatar source={avatar} className='size-10' />}
      heading={message}
      subline={place ? `${place} · ${time}` : time}
    />
  )
}

export default NotificationPaneHeader
