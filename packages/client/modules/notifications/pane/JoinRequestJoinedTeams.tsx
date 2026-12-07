import useRefreshInterval from '../../../hooks/useRefreshInterval'
import relativeDate, {MIN} from '../../../utils/date/relativeDate'
import type {JoinedTeam} from '../getJoinRequestState'
import NotificationPaneKeyValueList from './NotificationPaneKeyValueList'
import NotificationPaneSection from './NotificationPaneSection'

const getJoinedSectionLabel = (requesterName: string) => `Teams you added ${requesterName} to`
const getJoinedValue = (joinedAt: string) =>
  `Joined ${relativeDate(joinedAt, {now: new Date(Date.now()), smallDiff: 'just now'})}`

interface Props {
  requesterName: string
  joinedTeams: readonly JoinedTeam[]
}

const JoinRequestJoinedTeams = ({requesterName, joinedTeams}: Props) => {
  useRefreshInterval(MIN)
  return (
    <NotificationPaneSection label={getJoinedSectionLabel(requesterName)}>
      <NotificationPaneKeyValueList
        rows={joinedTeams.map(({id, name, joinedAt}) => ({
          key: id,
          name,
          value: getJoinedValue(joinedAt)
        }))}
      />
    </NotificationPaneSection>
  )
}

export default JoinRequestJoinedTeams
