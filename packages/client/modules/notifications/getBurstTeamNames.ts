import type {NotificationBurst} from './groupNotificationBursts'

const getBurstTeamNames = (burst: NotificationBurst | null | undefined) =>
  burst && burst.teamNames.length > 1 ? burst.teamNames : null

export default getBurstTeamNames
