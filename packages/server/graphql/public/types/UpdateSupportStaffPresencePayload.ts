import type {UpdateSupportStaffPresencePayloadResolvers} from '../resolverTypes'

export type UpdateSupportStaffPresencePayloadSource = {threadId: number; isStaffOnline?: boolean}

const UpdateSupportStaffPresencePayload: UpdateSupportStaffPresencePayloadResolvers = {
  thread: async ({threadId, isStaffOnline}, _args, {dataLoader}) => {
    const thread = await dataLoader.get('supportThreads').loadNonNull(threadId)
    return isStaffOnline === undefined ? thread : {...thread, isStaffOnline}
  }
}

export default UpdateSupportStaffPresencePayload
