import type {ReactNode} from 'react'
import accentTextLinkClassName from '../../../ui/accentTextLinkClassName'
import {cn} from '../../../ui/cn'
import Group from '../../../ui/icons/Group'
import Info from '../../../ui/icons/Info'
import type {TeamInvitationState} from '../getTeamInvitationState'
import NotificationPaneNote from './NotificationPaneNote'

interface Props {
  state: TeamInvitationState
  teamName: string
  inviterName: string
  inviterEmail: string
  navLabel: string
}

const getNoteText = ({state, teamName, inviterName, inviterEmail, navLabel}: Props): ReactNode => {
  switch (state) {
    case 'open':
      return `Once you join, ${teamName}’s activities show up in ${navLabel}, and you can see its tasks and the Pages shared with it.`
    case 'joined':
      return `${teamName}’s activities now show up in ${navLabel}, and you can see its tasks and the Pages shared with it.`
    case 'expired':
      return (
        <>
          The invitation to {teamName} has expired. Reach out to {inviterName} at{' '}
          <a
            href={`mailto:${inviterEmail}`}
            className={cn(accentTextLinkClassName, 'wrap-anywhere inline')}
          >
            {inviterEmail}
          </a>{' '}
          to request a new one.
        </>
      )
    case 'used':
      return `The invitation to ${teamName} has already been redeemed.`
  }
}

const TeamInvitationNote = (props: Props) => {
  const noteIcon = props.state === 'open' || props.state === 'joined' ? Group : Info
  return (
    <NotificationPaneNote icon={noteIcon} className='mt-6'>
      {getNoteText(props)}
    </NotificationPaneNote>
  )
}

export default TeamInvitationNote
