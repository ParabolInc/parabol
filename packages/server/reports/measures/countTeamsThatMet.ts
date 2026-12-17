import {expressionBuilder, sql} from 'kysely'
import getKysely from '../../postgres/getKysely'
import {
  hasEnoughMembers,
  isCountedMeetingInWindow,
  isMeetingInWindow
} from '../../postgres/teamActivityCriteria'
import type {ReportMeasureQuery} from '../reportMeasureTypes'
import {groupReportRows, isAnyOf, toTimestampArray} from '../reportQueries'

interface MeetingStep {
  start: Date
  end: Date
  index: number
}

// A step's bounds are only known once it is joined, so Postgres would read every meeting the teams ever held and
// then drop the ones outside each step. The whole period's bounds are known up front, and its indexes can read by them
const selectStepMeetings = ({teamIds, stepStarts, stepEnds}: ReportMeasureQuery) => {
  const periodStart = stepStarts[0]!
  const periodEnd = stepEnds[stepEnds.length - 1]!
  return getKysely()
    .selectFrom(
      sql<MeetingStep>`unnest(${toTimestampArray(stepStarts)}, ${toTimestampArray(stepEnds)}) WITH ORDINALITY`.as<'Step'>(
        sql`${sql.id('Step')}(${sql.id('start')}, ${sql.id('end')}, ${sql.id('index')})`
      )
    )
    .innerJoin('NewMeeting as m', (join) =>
      join.on(({and, ref}) => {
        const meeting = {
          id: ref('m.id'),
          createdAt: ref('m.createdAt'),
          endedAt: ref('m.endedAt')
        }
        return and([
          isAnyOf(ref('m.teamId'), teamIds),
          isMeetingInWindow(meeting, periodStart, periodEnd),
          isCountedMeetingInWindow(meeting, ref('Step.start'), ref('Step.end'))
        ])
      })
    )
}

// The same rule as activeTeamCount, applied to each step instead of the last 30 days
const countTeamsThatMet = (query: ReportMeasureQuery) => {
  const from = selectStepMeetings(query)
  const eb = expressionBuilder(from)
  return groupReportRows(query, from, {
    stepIndex: eb.cast<number>('Step.index', 'integer'),
    where: [hasEnoughMembers(eb.ref('m.teamId'))],
    dimensions: {
      TEAM: eb.ref('m.teamId'),
      MEETING_TYPE: eb.cast<string>('m.meetingType', 'text')
    },
    value: eb.cast<number>(eb.fn.count('m.teamId').distinct(), 'integer')
  })
}

export default countTeamsThatMet
