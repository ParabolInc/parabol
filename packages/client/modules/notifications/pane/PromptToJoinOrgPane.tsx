import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PromptToJoinOrgPane_notification$key} from '../../../__generated__/PromptToJoinOrgPane_notification.graphql'
import OrgAvatar from '../../../components/OrgAvatar'
import useFocusRescue from '../../../hooks/useFocusRescue'
import Group from '../../../ui/icons/Group'
import NotificationGenericPane from './NotificationGenericPane'
import NotificationNotNowButton from './NotificationNotNowButton'
import NotificationObjectCard from './NotificationObjectCard'
import NotificationPaneNote from './NotificationPaneNote'
import NotificationPaneSection from './NotificationPaneSection'

const COMPANY_SECTION_LABEL = 'Your company'
const COMPANY_CARD_LINE = 'Team leads there review join requests'
const JOIN_NOTE = 'If they accept, they choose which of their teams you join.'
const getSignUpReason = (activeDomain: string) =>
  `Because you signed up with ${/^[aeiou]/i.test(activeDomain) ? 'an' : 'a'} ${activeDomain} address`

interface Props {
  notification: PromptToJoinOrgPane_notification$key
}

const PromptToJoinOrgPane = ({notification: notificationRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment PromptToJoinOrgPane_notification on NotifyPromptToJoinOrg {
        id
        activeDomain
        domainJoinRequest {
          id
        }
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  const {id: notificationId, activeDomain, domainJoinRequest} = notification
  const isRequestSent = domainJoinRequest != null
  const resolvedLineRef = useFocusRescue<HTMLDivElement>(!isRequestSent)
  return (
    <NotificationGenericPane
      notification={notification}
      place={getSignUpReason(activeDomain)}
      secondaryAction={
        isRequestSent ? null : <NotificationNotNowButton notificationId={notificationId} />
      }
      resolvedLineRef={resolvedLineRef}
    >
      <NotificationPaneSection label={COMPANY_SECTION_LABEL}>
        <NotificationObjectCard
          tile={<OrgAvatar className='size-10' />}
          title={activeDomain}
          meta={COMPANY_CARD_LINE}
        />
      </NotificationPaneSection>
      <NotificationPaneNote icon={Group} className='mt-6'>
        {JOIN_NOTE}
      </NotificationPaneNote>
    </NotificationGenericPane>
  )
}

export default PromptToJoinOrgPane
