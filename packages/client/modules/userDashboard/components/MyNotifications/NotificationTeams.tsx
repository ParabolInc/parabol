import {Fragment} from 'react'
import type {ChatChannels} from './chatChannelOptions'
import NotificationOrganizationHeading from './NotificationOrganizationHeading'
import NotificationTeamRow from './NotificationTeamRow'
import NotificationTeamsHeader from './NotificationTeamsHeader'
import type {NotificationSettings} from './notificationSettingsTypes'

interface Props {
  settings: NotificationSettings
  chatChannels: ChatChannels
}

const NotificationTeams = ({settings, chatChannels}: Props) => {
  const {teams, organizations} = settings
  const organizationsWithTeams = organizations.filter(({organization}) =>
    teams.some(({team}) => team.orgId === organization.id)
  )
  return (
    <div className='rounded-lg border border-hairline bg-surface-card'>
      <NotificationTeamsHeader />
      {organizationsWithTeams.map((organizationDefault) => {
        const organizationTeams = teams.filter(
          ({team}) => team.orgId === organizationDefault.organization.id
        )
        return (
          <Fragment key={organizationDefault.organization.id}>
            <NotificationOrganizationHeading
              organizationDefault={organizationDefault}
              showsOrganizationName={organizationsWithTeams.length > 1}
              connectTeamId={organizationTeams[0]!.team.id}
              settings={settings}
              chatChannels={chatChannels}
            />
            {organizationTeams.map((teamPreference) => (
              <NotificationTeamRow
                key={teamPreference.team.id}
                teamPreference={teamPreference}
                organizationDefault={organizationDefault}
                settings={settings}
                chatChannels={chatChannels}
              />
            ))}
          </Fragment>
        )
      })}
    </div>
  )
}

export default NotificationTeams
