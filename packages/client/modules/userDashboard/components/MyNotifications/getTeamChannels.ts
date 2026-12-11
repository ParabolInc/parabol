import type {
  OrganizationNotificationDefault,
  TeamNotificationPreference
} from './notificationSettingsTypes'

/** Where a team posts: its own channels, else its organization's default, unless the user chose none */
const getTeamChannels = (
  teamPreference: TeamNotificationPreference,
  organizationDefault: OrganizationNotificationDefault | undefined
) => {
  const {channels, hasNoChannel} = teamPreference
  if (channels.length > 0 || hasNoChannel) return {channels, isInherited: false}
  return {channels: organizationDefault?.channels ?? [], isInherited: true}
}

export default getTeamChannels
