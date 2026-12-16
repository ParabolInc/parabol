import type {JoinRequestTeam} from '../getJoinRequestState'
import JoinRequestTeamOption from './JoinRequestTeamOption'
import paneListClassName from './paneListClassName'

const getTeamListLabel = (requesterName: string) => `Teams to add ${requesterName} to`

interface Props {
  teams: readonly JoinRequestTeam[]
  requesterName: string
  pickedTeamIds: readonly string[]
  onToggle: (teamId: string) => void
}

const JoinRequestTeamPicker = ({teams, requesterName, pickedTeamIds, onToggle}: Props) => {
  return (
    <ul aria-label={getTeamListLabel(requesterName)} className={paneListClassName}>
      {teams.map((team) => (
        <JoinRequestTeamOption
          key={team.id}
          team={team}
          requesterName={requesterName}
          isPicked={pickedTeamIds.includes(team.id)}
          onToggle={() => onToggle(team.id)}
        />
      ))}
    </ul>
  )
}

export default JoinRequestTeamPicker
