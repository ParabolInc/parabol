import type {UpdateTeamNotificationPreferencePayloadResolvers} from '../resolverTypes'

export type UpdateTeamNotificationPreferencePayloadSource = {
  userId: string
}

const UpdateTeamNotificationPreferencePayload: UpdateTeamNotificationPreferencePayloadResolvers = {
  user: ({userId}, _args, {dataLoader}) => dataLoader.get('users').loadNonNull(userId)
}

export default UpdateTeamNotificationPreferencePayload
