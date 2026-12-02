import type {Extra} from 'graphql-ws/use/uWebSockets'
import closeGraphQLSocketWhenIdle from './closeGraphQLSocketWhenIdle'
import getActiveTeamIds from './postgres/queries/getActiveTeamIds'
import resubscribeSocket from './resubscribeSocket'
import {Logger} from './utils/Logger'

// A socket's new token copies the teams of an earlier one, which may have lost some since, so read them again.
// The latest read wins, because an earlier one may have started before a later change.
// The token keeps its jti and iat, so this never turns an ended session's token into a live one
const refreshSocketTeams = async (extra: Extra) => {
  const teamRead = Symbol('teamRead')
  extra.latestTeamRead = teamRead
  try {
    const tms = await getActiveTeamIds(extra.viewerId)
    if (extra.latestTeamRead !== teamRead) return
    extra.authToken = {...extra.authToken, tms}
    resubscribeSocket(extra)
  } catch (e) {
    Logger.error(e)
    // reconnecting reads the session and its teams again
    await closeGraphQLSocketWhenIdle(extra, 'Access changed')
  }
}

export default refreshSocketTeams
