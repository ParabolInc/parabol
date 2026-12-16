import {RRule} from 'rrule'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import {fromRRuleDateTime} from '../../shared/rruleUtil'
import {cn} from '../../ui/cn'
import {toHumanReadable} from '../../utils/humanReadableRecurrenceRule'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'

interface Props {
  teams: readonly {
    readonly name: string
    readonly activeMeetingSeries: readonly {
      readonly id: string
      readonly title: string
      readonly meetingType: MeetingTypeEnum
      readonly recurrenceRule: string
    }[]
  }[]
}

// the cadence text only knows weekly rules, which is all a schedule can make
const getCadence = (recurrenceRule: string) => {
  try {
    const rrule = RRule.fromString(recurrenceRule)
    return `${toHumanReadable(rrule)} at ${fromRRuleDateTime(rrule).local().format('h:mm A')}`
  } catch {
    return ''
  }
}

const MeetingCalendarSeriesList = ({teams}: Props) => {
  const series = teams.flatMap(({name: teamName, activeMeetingSeries}) =>
    activeMeetingSeries.map((meetingSeries) => ({...meetingSeries, teamName}))
  )
  return (
    <section className='flex flex-col gap-3'>
      <h2 className='m-0 font-semibold text-sm'>Repeating</h2>
      {series.length === 0 ? (
        <p className='m-0 text-fg-secondary text-sm'>No meetings repeat yet.</p>
      ) : (
        <ul className='m-0 flex list-none flex-col gap-2.5 p-0'>
          {series.map(({id, title, meetingType, recurrenceRule, teamName}) => (
            <li key={id} className='flex gap-2'>
              <span
                className={cn(
                  'mt-1.5 size-2 shrink-0 rounded-full bg-current',
                  MEETING_TYPE_INFO[meetingType].ink
                )}
              />
              <span className='flex min-w-0 flex-col'>
                <span className='truncate font-semibold text-sm'>{title}</span>
                <span className='text-fg-secondary text-xs'>
                  {[teamName, getCadence(recurrenceRule)].filter(Boolean).join(' · ')}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default MeetingCalendarSeriesList
