import getDefaultIdlePicks from './getDefaultIdlePicks'
import getEndingSoonMeetings from './getEndingSoonMeetings'
import getIdleMeetings from './getIdleMeetings'
import getNowCards, {type NowCard, type NowCardsInput, type NowMeeting} from './getNowCards'

export interface IdleNudgeCounts {
  readyCount: number
  needsLookCount: number
}

export interface ActivitiesNowInput extends Omit<NowCardsInput, 'isIdle'> {
  now: number
  hasLandedWithResult: boolean
  isIdleEndRunning: boolean
}

export interface ActivitiesNow {
  nowCards: NowCard[]
  endingSoonMeetings: NowMeeting[]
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
  const endingSoonMeetings = getEndingSoonMeetings({teams, teamFilterIds})
  const idleMeetingCount = idleMeetingIds.size
  const {pickedIds, needsLookIds} = getDefaultIdlePicks(idleMeetings)
  const isIdleNudgeHeld = hasLandedWithResult || isIdleEndRunning
  const idleNudgeCounts =
    idleMeetingCount > 0 && !isIdleNudgeHeld
      ? {readyCount: pickedIds.size, needsLookCount: needsLookIds.size}
      : null
  return {
    nowCards,
    endingSoonMeetings,
    idleMeetingCount,
    isNowQuiet:
      nowCards.length === 0 &&
      ((idleMeetingCount > 0 && !teamFilterIds) || endingSoonMeetings.length > 0),
    idleNudgeCounts,
    isIdleLinkShown: idleMeetingCount > 0 && !idleNudgeCounts
  }
}

export default getActivitiesNow
