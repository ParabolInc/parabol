import plural from '~/utils/plural'
import type {IdleNudgeCounts} from './getActivitiesNow'

export interface IdleNudgeCopy {
  title: string
  body: string
}

const getReadyBody = (readyCount: number) =>
  `${plural(readyCount, 'It has', 'They have')} had no activity for a month or more, and ending ${plural(readyCount, 'it', 'them')} saves what was shared to ${plural(readyCount, 'its summary', 'their summaries')}.`

const getNeedsLookBody = (needsLookCount: number) =>
  `${plural(needsLookCount, 'It has', 'They have')} had no activity for a month or more, but ending ${plural(needsLookCount, 'it', 'them')} would archive ${plural(needsLookCount, 'its team’s', 'their teams’')} done tasks, so the review leaves ${plural(needsLookCount, 'it', 'them')} for you to pick.`

const getTail = ({readyCount, needsLookCount, recentCount}: IdleNudgeCounts) => {
  const tailParts: string[] = []
  if (readyCount > 0 && needsLookCount > 0) {
    tailParts.push(
      `${needsLookCount} more old ${plural(needsLookCount, 'one')} ${plural(needsLookCount, 'needs', 'need')} a look first`
    )
  }
  if (recentCount > 0) {
    tailParts.push(`${recentCount} ${plural(recentCount, 'has', 'have')} been idle under a month`)
  }
  return tailParts.length > 0 ? ` ${tailParts.join('; ')}.` : ''
}

const getIdleNudgeCopy = (idleNudgeCounts: IdleNudgeCounts): IdleNudgeCopy => {
  const {readyCount, needsLookCount} = idleNudgeCounts
  const tail = getTail(idleNudgeCounts)
  if (readyCount > 0) {
    return {
      title: `${readyCount} ${plural(readyCount, 'meeting')} ${plural(readyCount, 'is', 'are')} ready to end`,
      body: `${getReadyBody(readyCount)}${tail}`
    }
  }
  return {
    title: `${needsLookCount} old ${plural(needsLookCount, 'meeting')} ${plural(needsLookCount, 'needs', 'need')} a look`,
    body: `${getNeedsLookBody(needsLookCount)}${tail}`
  }
}

export default getIdleNudgeCopy
