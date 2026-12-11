import ms from 'ms'
import getRedis, {type RedisPipelineResponse} from '../getRedis'

const DENIALS_BEFORE_SENDING_HOME = 3
const DENIAL_WINDOW = ms('10m')

// Tabs loaded before Dec 2026 ask for a page they were denied again on every reconnect, and when it is their only doc
// the server closes their socket each minute, so they ask forever. They navigate home when a page is refused as
// InvalidDocument, which loads current code. A tab reconnects to any server, so its denials are counted in redis
export const shouldSendOldTabHome = async (sessionId: string, documentName: string) => {
  const key = `yjsDeniedPage:${sessionId}:${documentName}`
  const [denialCountResponse] = (await getRedis()
    .multi()
    .incr(key)
    .pexpire(key, DENIAL_WINDOW)
    .exec()) as [RedisPipelineResponse<number>, RedisPipelineResponse<number>]
  return (denialCountResponse[1] ?? 0) >= DENIALS_BEFORE_SENDING_HOME
}
