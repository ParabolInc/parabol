import type {NotifyKickedOutResolvers} from '../resolverTypes'

const NotifyKickedOut: NotifyKickedOutResolvers = {
  __isTypeOf: ({type}) => type === 'KICKED_OUT',
  evictor: async ({evictorUserId}, _args, {dataLoader}) => {
    return dataLoader.get('users').loadNonNull(evictorUserId)
  },

  team: ({teamId}, _args, {dataLoader}) => {
    return dataLoader.get('teams').loadNonNull(teamId)
  },

  organization: async ({teamId}, _args, {dataLoader}) => {
    const {orgId} = await dataLoader.get('teams').loadNonNull(teamId)
    return dataLoader.get('organizations').loadNonNull(orgId)
  }
}

export default NotifyKickedOut
