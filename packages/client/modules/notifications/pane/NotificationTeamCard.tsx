import type {ReactNode} from 'react'
import TeamAvatar from '../../../components/TeamAvatar/TeamAvatar'
import NotificationObjectCard from './NotificationObjectCard'

interface Props {
  teamId: string
  teamName: string
  tag?: ReactNode
  meta: string
}

const NotificationTeamCard = ({teamId, teamName, tag, meta}: Props) => (
  <NotificationObjectCard
    tile={
      <TeamAvatar
        className='mr-0 h-10 w-10 rounded-md text-base'
        teamId={teamId}
        teamName={teamName}
      />
    }
    title={teamName}
    tag={tag}
    meta={meta}
  />
)

export default NotificationTeamCard
