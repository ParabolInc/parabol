import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {RequestToJoinOrgPane_notification$key} from '../../../__generated__/RequestToJoinOrgPane_notification.graphql'
import useFocusRescue from '../../../hooks/useFocusRescue'
import Info from '../../../ui/icons/Info'
import getJoinRequestState from '../getJoinRequestState'
import JoinRequestAddButton from './JoinRequestAddButton'
import JoinRequestJoinedTeams from './JoinRequestJoinedTeams'
import JoinRequestTeamPicker from './JoinRequestTeamPicker'
import NotificationGenericPane from './NotificationGenericPane'
import NotificationNotNowButton from './NotificationNotNowButton'
import NotificationPaneNote from './NotificationPaneNote'
import NotificationPaneSection from './NotificationPaneSection'

const REQUEST_MISSING_NOTE = 'Request expired or deleted'
const getPickSectionLabel = (requesterName: string) => `Which teams should ${requesterName} join?`

interface Props {
  notification: RequestToJoinOrgPane_notification$key
}

const RequestToJoinOrgPane = ({notification: notificationRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment RequestToJoinOrgPane_notification on NotifyRequestToJoinOrg {
        id
        createdAt
        name
        email
        requestCreatedBy
        domainJoinRequest {
          id
          ...getJoinRequestState_domainJoinRequest @relay(mask: false)
        }
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  const {id: notificationId, name, email, domainJoinRequest} = notification
  const requestState = getJoinRequestState(notification)
  const requesterName = name || email
  const [pickedTeamIds, setPickedTeamIds] = useState<string[]>([])
  const resolvedLineRef = useFocusRescue<HTMLDivElement>(requestState.kind === 'open')
  const togglePick = (teamId: string) =>
    setPickedTeamIds((teamIds) =>
      teamIds.includes(teamId)
        ? teamIds.filter((pickedTeamId) => pickedTeamId !== teamId)
        : [...teamIds, teamId]
    )
  const isOpen = requestState.kind === 'open' && domainJoinRequest != null
  const addableTeamIds =
    requestState.kind === 'open'
      ? pickedTeamIds.filter((teamId) =>
          requestState.teams.some(({id, isRequesterOn}) => id === teamId && !isRequesterOn)
        )
      : []
  return (
    <NotificationGenericPane
      notification={notification}
      place={email}
      mainAction={
        isOpen ? (
          <JoinRequestAddButton
            requestId={domainJoinRequest.id}
            notificationId={notificationId}
            teamIds={addableTeamIds}
          />
        ) : null
      }
      secondaryAction={isOpen ? <NotificationNotNowButton notificationId={notificationId} /> : null}
      resolvedLineRef={resolvedLineRef}
    >
      {requestState.kind === 'open' && (
        <NotificationPaneSection label={getPickSectionLabel(requesterName)}>
          <JoinRequestTeamPicker
            teams={requestState.teams}
            requesterName={requesterName}
            pickedTeamIds={pickedTeamIds}
            onToggle={togglePick}
          />
        </NotificationPaneSection>
      )}
      {requestState.kind === 'joined' && (
        <JoinRequestJoinedTeams
          requesterName={requesterName}
          joinedTeams={requestState.joinedTeams}
        />
      )}
      {requestState.kind === 'missing' && (
        <NotificationPaneNote icon={Info} className='mt-6'>
          {REQUEST_MISSING_NOTE}
        </NotificationPaneNote>
      )}
    </NotificationGenericPane>
  )
}

export default RequestToJoinOrgPane
