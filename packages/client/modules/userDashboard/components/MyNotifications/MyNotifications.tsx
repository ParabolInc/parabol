import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, useFragment, usePreloadedQuery} from 'react-relay'
import type {MyNotifications_viewer$key} from '../../../../__generated__/MyNotifications_viewer.graphql'
import type {MyNotificationsQuery} from '../../../../__generated__/MyNotificationsQuery.graphql'
import useDocumentTitle from '../../../../hooks/useDocumentTitle'
import UserSettingsWrapper from '../UserSettingsWrapper/UserSettingsWrapper'
import AllTeamsNotificationGrid from './AllTeamsNotificationGrid'
import NotificationTeams from './NotificationTeams'
import {getNotificationWays} from './notificationWays'
import useChatChannels from './useChatChannels'

interface Props {
  queryRef: PreloadedQuery<MyNotificationsQuery>
}

const query = graphql`
  query MyNotificationsQuery {
    viewer {
      ...MyNotifications_viewer
    }
  }
`

const sectionTitleClassName = 'm-0 font-semibold text-base leading-6'
const sectionNoteClassName = 'm-0 mb-3 text-fg-secondary'

const MyNotifications = ({queryRef}: Props) => {
  const data = usePreloadedQuery<MyNotificationsQuery>(query, queryRef)
  const viewer = useFragment<MyNotifications_viewer$key>(
    graphql`
      fragment MyNotifications_viewer on User {
        notificationSettings {
          events {
            event
            ways
            deliverableWays
          }
          teams {
            team {
              id
              name
              orgId
            }
            isMuted
            hasNoChannel
            channels {
              ...MyNotifications_channel @relay(mask: false)
            }
            events {
              event
              ways
              deliverableWays
            }
          }
          organizations {
            organization {
              id
              name
            }
            channels {
              ...MyNotifications_channel @relay(mask: false)
            }
          }
          connections {
            service
            connectionId
            name
            accountName
            accountId
            directChannelId
            accessToken
          }
          pushSubscriptionEndpoints
        }
        integrationProviders {
          id
          service
          scope
          teamId
          orgId
          ... on IntegrationProviderOAuth2 {
            clientId
            serverBaseUrl
            tenantId
          }
        }
      }
    `,
    data.viewer
  )
  useDocumentTitle('Notification Settings | Parabol', 'Notification Settings')
  const {notificationSettings} = viewer
  const chatChannels = useChatChannels(
    notificationSettings.connections,
    viewer.integrationProviders
  )
  return (
    <UserSettingsWrapper>
      <div className='w-full max-w-[720px] pt-6 pb-12 text-fg-primary text-sm leading-5'>
        <h1 className='m-0 mb-4 font-semibold text-2xl leading-8'>Notification Settings</h1>
        <h2 className={sectionTitleClassName}>All teams</h2>
        <p className={sectionNoteClassName}>
          How you hear about each thing. A team below can differ.
        </p>
        <AllTeamsNotificationGrid
          eventSettings={notificationSettings.events}
          ways={getNotificationWays(notificationSettings.connections, notificationSettings.events)}
          pushSubscriptionEndpoints={notificationSettings.pushSubscriptionEndpoints}
        />
        <p className='m-0 mt-2 mb-8 text-[13px] text-fg-secondary'>
          Invitations, billing notices, access requests and team removals always arrive in-app.
          Anything left unread there is emailed the next day, unless it was already emailed.
        </p>
        <h2 className={sectionTitleClassName}>Teams</h2>
        <p className={sectionNoteClassName}>
          Switch a team off to ignore it, or change what it sends.
        </p>
        <NotificationTeams settings={notificationSettings} chatChannels={chatChannels} />
      </div>
    </UserSettingsWrapper>
  )
}

graphql`
  fragment MyNotifications_channel on NotificationChannel {
    id
    service
    connectionId
    connectionName
    channelId
    channelName
  }
`

export default MyNotifications
