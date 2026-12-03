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
  hasLandedWithResult: boolean
  isIdleEndRunning: boolean
}

export interface ActivitiesNow {
  nowCards: NowCard[]
  idleMeetingCount: number
  isNowQuiet: boolean
  idleNudgeCounts: IdleNudgeCounts | null
  isIdleLinkShown: boolean
}

const getActivitiesNow = (input: ActivitiesNowInput): ActivitiesNow => {
  const {teams, viewerId, teamFilterIds, now, hasLandedWithResult, isIdleEndRunning} = input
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
  const isIdleNudgeHeld = hasLandedWithResult || isIdleEndRunning
  const idleNudgeCounts =
    hasOldIdleMeetings && !isIdleNudgeHeld
      ? {
          readyCount: pickedIds.size,
          needsLookCount: needsLookIds.size,
          recentCount: idleMeetings.filter(({idleDays}) => idleDays < OLD_IDLE_DAYS).length
        }
      : null
  return {
    nowCards,
    idleMeetingCount,
    isNowQuiet: nowCards.length === 0 && idleMeetingCount > 0 && !teamFilterIds,
    idleNudgeCounts,
    isIdleLinkShown: idleMeetingCount > 0 && !idleNudgeCounts
  }
}

export default getActivitiesNow
