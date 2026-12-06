import {useNavigate} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {RequestToJoinOrgContent_notification$key} from '~/__generated__/RequestToJoinOrgContent_notification.graphql'
import formatNameList from '../../../utils/formatNameList'
import openRequestToJoinOrgReview from '../../../utils/openRequestToJoinOrgReview'
import plural from '../../../utils/plural'
import getJoinRequestState from '../getJoinRequestState'
import type {NotificationContentRender} from './NotificationContent'

const REVIEW_SHORT_LABEL = 'Review'
const getReviewLabel = (email: string) => `${REVIEW_SHORT_LABEL} ${email}`
const getAddedLabel = (teamCount: number) => `Added to ${teamCount} ${plural(teamCount, 'team')}`
const getJoinedSentence = (requesterName: string, teamNames: string[]) =>
  `${requesterName} joined ${formatNameList(teamNames)}`

interface Props {
  notification: RequestToJoinOrgContent_notification$key
  children: NotificationContentRender
}

const RequestToJoinOrgContent = ({notification: notificationRef, children}: Props) => {
  const notification = useFragment(
    graphql`
      fragment RequestToJoinOrgContent_notification on NotifyRequestToJoinOrg {
        createdAt
        name
        email
        picture
        requestCreatedBy
        domainJoinRequestId
        domainJoinRequest {
          ...getJoinRequestState_domainJoinRequest @relay(mask: false)
        }
      }
    `,
    notificationRef
  )
  const navigate = useNavigate()
  const {name, email, picture, domainJoinRequestId} = notification
  const requestState = getJoinRequestState(notification)
  const requesterName = name || email
  const joinedTeams = requestState.kind === 'joined' ? requestState.joinedTeams : null
  return children({
    avatar: {kind: 'person', picture: picture ?? null},
    message: (
      <>
        <b>{requesterName}</b> wants to join your organization
      </>
    ),
    place: null,
    action:
      requestState.kind === 'open'
        ? {
            label: getReviewLabel(email),
            shortLabel: REVIEW_SHORT_LABEL,
            onAct: () => openRequestToJoinOrgReview(navigate, domainJoinRequestId)
          }
        : null,
    resolvedLabel: joinedTeams ? getAddedLabel(joinedTeams.length) : undefined,
    resolvedSentence: joinedTeams
      ? getJoinedSentence(
          requesterName,
          joinedTeams.map(({name: teamName}) => teamName)
        )
      : undefined
  })
}

export default RequestToJoinOrgContent
