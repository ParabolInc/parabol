import getDefaultIdlePicks from './getDefaultIdlePicks'
import {OLD_IDLE_DAYS} from './getIdleDays'
import getIdleMeetings from './getIdleMeetings'
import getNowCards, {type NowCard, type NowCardsInput} from './getNowCards'

export interface IdleNudgeCounts {
  readyCount: number
  needsLookCount: number
  recentCount: number
}

export interface ActivitiesNowInput extends Omit<NowCardsInput, 'isIdle'> {
  now: number
}

export interface ActivitiesNow {
  nowCards: NowCard[]
  idleMeetingCount: number
  isNowQuiet: boolean
  idleNudgeCounts: IdleNudgeCounts | null
}

const getActivitiesNow = (input: ActivitiesNowInput): ActivitiesNow => {
  const {teams, viewerId, teamFilterIds, now} = input
  const idleMeetings = getIdleMeetings(teams, now)
  const idleMeetingIds = new Set(idleMeetings.map(({id}) => id))
  const nowCards = getNowCards({
    teams,
    viewerId,
    teamFilterIds,
    isIdle: ({id}) => idleMeetingIds.has(id)
  })
  const idleMeetingCount = idleMeetingIds.size
  const {pickedIds, needsLookIds} = getDefaultIdlePicks(idleMeetings)
  const hasOldIdleMeetings = pickedIds.size + needsLookIds.size > 0
  return {
    nowCards,
    idleMeetingCount,
    isNowQuiet: nowCards.length === 0 && idleMeetingCount > 0 && !teamFilterIds,
    idleNudgeCounts: hasOldIdleMeetings
      ? {
          readyCount: pickedIds.size,
          needsLookCount: needsLookIds.size,
          recentCount: idleMeetings.filter(({idleDays}) => idleDays < OLD_IDLE_DAYS).length
        }
      : null
  }
}

export default getActivitiesNow
