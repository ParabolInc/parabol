import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PromptToJoinOrgContent_notification$key} from '~/__generated__/PromptToJoinOrgContent_notification.graphql'
import useAtmosphere from '../../../hooks/useAtmosphere'
import {snackOnError} from '../../../mutations/handlers/snackOnError'
import useRequestToJoinDomainMutation from '../../../mutations/useRequestToJoinDomainMutation'
import recordSentJoinRequest from '../recordSentJoinRequest'
import type {NotificationContentRender} from './NotificationContent'

const REQUEST_TO_JOIN_LABEL = 'Request to join'
const REQUEST_SENT_LABEL = 'Request sent'
const getRequestSentSentence = (activeDomain: string) =>
  `${REQUEST_SENT_LABEL}. A team lead at ${activeDomain} will review it.`

interface Props {
  notification: PromptToJoinOrgContent_notification$key
  children: NotificationContentRender
}

const PromptToJoinOrgContent = ({notification: notificationRef, children}: Props) => {
  const {
    id: notificationId,
    activeDomain,
    domainJoinRequest
  } = useFragment(
    graphql`
      fragment PromptToJoinOrgContent_notification on NotifyPromptToJoinOrg {
        id
        activeDomain
        domainJoinRequest {
          id
        }
      }
    `,
    notificationRef
  )
  const atmosphere = useAtmosphere()
  const [request, submitting] = useRequestToJoinDomainMutation()
  const isRequestSent = domainJoinRequest != null
  return children({
    avatar: {kind: 'parabol'},
    message: (
      <>
        Your teammates at <b>{activeDomain}</b> use Parabol
      </>
    ),
    place: null,
    action: {
      label: REQUEST_TO_JOIN_LABEL,
      onAct: (onRefused) => {
        if (submitting) return
        request({
          variables: {},
          updater: (store) => recordSentJoinRequest(store, notificationId),
          onError: (error) => {
            snackOnError(atmosphere, 'requestToJoinDomainError')(error)
            onRefused()
          }
        })
      }
    },
    resolvedLabel: isRequestSent ? REQUEST_SENT_LABEL : undefined,
    resolvedSentence: isRequestSent ? getRequestSentSentence(activeDomain) : undefined
  })
}

export default PromptToJoinOrgContent
