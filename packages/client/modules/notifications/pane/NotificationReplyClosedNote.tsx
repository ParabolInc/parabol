import Info from '../../../ui/icons/Info'
import type {ReplyAvailability} from './getReplyAvailability'
import NotificationPaneNote from './NotificationPaneNote'

interface Props {
  availability: ReplyAvailability
  meetingName: string
}

const getClosedNoteText = (availability: ReplyAvailability, meetingName: string) => {
  switch (availability) {
    case 'notInMeeting':
      return `Reply once you’ve joined ${meetingName}.`
    case 'meetingEnded':
      return `${meetingName} has ended, so replies are closed.`
    case 'open':
    case 'gone':
      return null
  }
}

const NotificationReplyClosedNote = ({availability, meetingName}: Props) => {
  const closedNoteText = getClosedNoteText(availability, meetingName)
  if (!closedNoteText) return null
  return (
    <NotificationPaneNote icon={Info} className='mt-4'>
      {closedNoteText}
    </NotificationPaneNote>
  )
}

export default NotificationReplyClosedNote
