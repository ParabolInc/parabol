import {useState} from 'react'
import {cn} from '../../ui/cn'
import ArrowUpward from '../../ui/icons/ArrowUpward'
import type {IdleAgeGroup, IdleAgeGroupKey} from './groupIdleMeetingsByAge'
import type {IdleMeeting} from './IdleMeetings'
import IdleMeetingsGroup from './IdleMeetingsGroup'
import idleTableColumns from './idleTableColumns'

interface Props {
  groups: IdleAgeGroup<IdleMeeting>[]
  pickedIds: ReadonlySet<string>
  isLocked: boolean
  onSetPicked: (meetingIds: readonly string[], isPicked: boolean) => void
}

const columnHeaderClassName =
  'inline-flex items-center gap-1 font-semibold text-fg-secondary text-xs leading-4'

const IdleMeetingsTable = (props: Props) => {
  const {groups, pickedIds, isLocked, onSetPicked} = props
  const [expandedGroupKeys, setExpandedGroupKeys] = useState(
    () => new Set<IdleAgeGroupKey>(['threeMonthsOrMore', 'oneToThreeMonths'])
  )
  const toggleExpanded = (groupKey: IdleAgeGroupKey) => {
    setExpandedGroupKeys((groupKeys) => {
      const nextGroupKeys = new Set(groupKeys)
      if (!nextGroupKeys.delete(groupKey)) nextGroupKeys.add(groupKey)
      return nextGroupKeys
    })
  }
  return (
    <div
      role='table'
      aria-label='Idle open meetings, grouped by time since last activity'
      className='mx-3 overflow-hidden rounded-lg bg-surface-card shadow-card'
    >
      <div role='rowgroup'>
        <div
          role='row'
          className={cn(
            idleTableColumns,
            'sr-only fuzzy-tablet:not-sr-only fuzzy-tablet:h-9 items-center fuzzy-tablet:pr-3'
          )}
        >
          <div role='columnheader'>
            <span className='sr-only'>Select</span>
          </div>
          <div role='columnheader' className={columnHeaderClassName}>
            Meeting
          </div>
          <div role='columnheader' className={columnHeaderClassName}>
            Team
          </div>
          <div role='columnheader' className={columnHeaderClassName}>
            Stopped at
          </div>
          <div role='columnheader' className={columnHeaderClassName}>
            What is in it
          </div>
          <div role='columnheader' aria-sort='ascending' className={columnHeaderClassName}>
            Last activity
            <ArrowUpward className='text-sm' />
          </div>
          <div role='columnheader' className={columnHeaderClassName}>
            Facilitator
          </div>
        </div>
      </div>
      {groups.map((group) => (
        <IdleMeetingsGroup
          key={group.key}
          group={group}
          pickedIds={pickedIds}
          isLocked={isLocked}
          isExpanded={expandedGroupKeys.has(group.key)}
          onToggleExpanded={() => toggleExpanded(group.key)}
          onSetPicked={onSetPicked}
        />
      ))}
    </div>
  )
}

export default IdleMeetingsTable
