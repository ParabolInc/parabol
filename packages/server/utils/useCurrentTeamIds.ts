import type {Plugin} from 'graphql-yoga'
import type {ServerContext} from '../yoga'
import {getActiveTeamIds} from './getActiveTeamIds'

export const useCurrentTeamIds = (): Plugin<ServerContext> => {
  return {
    async onContextBuilding({context, extendContext}) {
      const {authToken, request} = context
      if (!request || authToken?.aud !== 'action') return
      // the request's dataloader would cache these rows before a mutation changes them
      const tms = await getActiveTeamIds(authToken.sub)
      // a new AuthToken would reset iat, and useCheckBlacklist would let an ended session back in
      extendContext({authToken: {...authToken, tms}, tokenTeamIds: authToken.tms})
    }
  }
}
