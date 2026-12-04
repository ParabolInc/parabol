import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {IdleMeetingRow_meeting$key} from '../../__generated__/IdleMeetingRow_meeting.graphql'
import {Checkbox} from '../../ui/Checkbox/Checkbox'
import {cn} from '../../ui/cn'
import pickedRowClassName from '../../ui/pickedRowClassName'
import getStoppedAtLabel from './getStoppedAtLabel'
import IdleMeetingCell from './IdleMeetingCell'
import IdleMeetingContents from './IdleMeetingContents'
import IdleMeetingFacilitator from './IdleMeetingFacilitator'
import IdleMeetingLastActivity from './IdleMeetingLastActivity'
import IdleMeetingTitle from './IdleMeetingTitle'
import idleTableColumns from './idleTableColumns'

interface Props {
  meetingRef: IdleMeetingRow_meeting$key
  isPicked: boolean
  isLocked: boolean
  onToggle: () => void
}

const IdleMeetingRow = (props: Props) => {
  const {meetingRef, isPicked, isLocked, onToggle} = props
  const meeting = useFragment(
    graphql`
      fragment IdleMeetingRow_meeting on NewMeeting {
        id
        name
        meetingType
        updatedAt
        facilitatorStageId
        facilitatorUserId
        facilitator {
          user {
            picture
            preferredName
          }
        }
        team {
          id
          name
        }
        meetingSeries {
          id
          cancelledAt
        }
        phases {
          phaseType
          stages {
            id
            isComplete
          }
        }
        ...IdleMeetingContents_meeting
      }
    `,
    meetingRef
  )
  const {name, meetingType, updatedAt, facilitatorUserId, facilitator, team, meetingSeries} =
    meeting
  const isRecurring = !!meetingSeries && !meetingSeries.cancelledAt
  return (
    <div
      role='row'
      onClick={isLocked ? undefined : onToggle}
      className={cn(
        idleTableColumns,
        'fuzzy-tablet:min-h-12 fuzzy-tablet:items-center fuzzy-tablet:gap-y-0 gap-y-1 border-hairline border-t fuzzy-tablet:py-1.5 py-3 pr-3',
        isLocked ? 'cursor-default' : 'cursor-pointer',
        isPicked && pickedRowClassName,
        isLocked && !isPicked && 'opacity-50'
      )}
    >
      <div
        role='cell'
        className='fuzzy-tablet:row-span-1 row-span-6 flex justify-center fuzzy-tablet:pt-0 pt-0.5'
      >
        <Checkbox
          checked={isPicked}
          disabled={isLocked}
          className='disabled:cursor-default'
          onClick={(event) => event.stopPropagation()}
          onCheckedChange={onToggle}
          aria-label={`Select ${name}`}
        />
      </div>
      <IdleMeetingCell>
        <IdleMeetingTitle
          meetingId={meeting.id}
          name={name}
          meetingType={meetingType}
          isRecurring={isRecurring}
          isLocked={isLocked}
        />
      </IdleMeetingCell>
      <IdleMeetingCell phoneLabel='Team'>
        <span className='wrap-anywhere min-w-0'>{team?.name}</span>
      </IdleMeetingCell>
      <IdleMeetingCell phoneLabel='Stopped at'>{getStoppedAtLabel(meeting)}</IdleMeetingCell>
      <IdleMeetingCell>
        <IdleMeetingContents meetingRef={meeting} />
      </IdleMeetingCell>
      <IdleMeetingLastActivity updatedAt={updatedAt} />
      <IdleMeetingFacilitator
        facilitatorUserId={facilitatorUserId}
        picture={facilitator?.user?.picture}
        preferredName={facilitator?.user?.preferredName}
      />
    </div>
  )
}

export default IdleMeetingRow
