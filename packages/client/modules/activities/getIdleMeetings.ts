import getIdleDays, {type IdleClockMeeting} from './getIdleDays'

const getIdleMeetings = <T extends IdleClockMeeting>(
  teams: ReadonlyArray<{readonly activeMeetings: readonly T[]}>,
  now: number
) =>
  teams
    .flatMap(({activeMeetings}) => activeMeetings)
    .flatMap((meeting) => {
      const idleDays = getIdleDays(meeting, now)
      return idleDays === null ? [] : [{...meeting, idleDays}]
    })

export default getIdleMeetings
