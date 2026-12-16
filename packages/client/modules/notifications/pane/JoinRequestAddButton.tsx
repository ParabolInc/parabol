import useAcceptRequestToJoinDomainMutation from '../../../mutations/useAcceptRequestToJoinDomainMutation'
import useSetNotificationStatusMutation from '../../../mutations/useSetNotificationStatusMutation'
import {Button} from '../../../ui/Button/Button'
import plural from '../../../utils/plural'
import paneActionButtonClassName from './paneActionButtonClassName'

const PICK_A_TEAM_LABEL = 'Pick a team'
const getAddLabel = (teamCount: number) =>
  teamCount === 0 ? PICK_A_TEAM_LABEL : `Add to ${teamCount} ${plural(teamCount, 'team')}`

interface Props {
  requestId: string
  notificationId: string
  teamIds: readonly string[]
}

const JoinRequestAddButton = ({requestId, notificationId, teamIds}: Props) => {
  const [accept, submitting] = useAcceptRequestToJoinDomainMutation()
  const [setNotificationStatus] = useSetNotificationStatusMutation()
  const isLocked = teamIds.length === 0 || submitting
  const addTeams = () => {
    if (isLocked) return
    accept({
      variables: {requestId, teamIds},
      onCompleted: () => {
        setNotificationStatus({variables: {notificationId, status: 'CLICKED'}})
      }
    })
  }
  return (
    <Button
      variant='dialogPrimary'
      size='md'
      aria-disabled={isLocked}
      className={paneActionButtonClassName}
      onClick={addTeams}
    >
      {getAddLabel(teamIds.length)}
    </Button>
  )
}

export default JoinRequestAddButton
