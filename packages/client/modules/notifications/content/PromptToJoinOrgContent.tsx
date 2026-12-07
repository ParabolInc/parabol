import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PromptToJoinOrgContent_notification$key} from '~/__generated__/PromptToJoinOrgContent_notification.graphql'
import useAtmosphere from '../../../hooks/useAtmosphere'
import RequestToJoinDomainMutation from '../../../mutations/RequestToJoinDomainMutation'
import type {NotificationContentRender} from './NotificationContent'

interface Props {
  notification: PromptToJoinOrgContent_notification$key
  children: NotificationContentRender
}

const PromptToJoinOrgContent = ({notification: notificationRef, children}: Props) => {
  const {activeDomain} = useFragment(
    graphql`
      fragment PromptToJoinOrgContent_notification on NotifyPromptToJoinOrg {
        activeDomain
      }
    `,
    notificationRef
  )
  const atmosphere = useAtmosphere()
  return children({
    avatar: {kind: 'parabol'},
    message: (
      <>
        Your teammates at <b>{activeDomain}</b> use Parabol
      </>
    ),
    place: null,
    action: {
      label: 'Request to join',
      onAct: () => {
        RequestToJoinDomainMutation(atmosphere, {})
      }
    }
  })
}

export default PromptToJoinOrgContent
