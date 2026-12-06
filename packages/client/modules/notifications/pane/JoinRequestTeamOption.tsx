import {useId} from 'react'
import {Checkbox} from '../../../ui/Checkbox/Checkbox'
import {cn} from '../../../ui/cn'
import plural from '../../../utils/plural'
import type {JoinRequestTeam} from '../getJoinRequestState'

const getMemberCountLabel = (memberCount: number) =>
  `${memberCount} ${plural(memberCount, 'member')}`
const getAlreadyOnLabel = (requesterName: string, teamName: string) =>
  `${requesterName} is already on ${teamName}`

interface Props {
  team: JoinRequestTeam
  requesterName: string
  isPicked: boolean
  onToggle: () => void
}

const JoinRequestTeamOption = ({team, requesterName, isPicked, onToggle}: Props) => {
  const {name, memberCount, isRequesterOn} = team
  const checkboxId = useId()
  return (
    <li className='flex items-center gap-3 px-4 py-2.5'>
      <Checkbox
        id={checkboxId}
        className='shrink-0'
        checked={isPicked || isRequesterOn}
        disabled={isRequesterOn}
        onCheckedChange={onToggle}
      />
      <label
        htmlFor={checkboxId}
        className={cn(
          'flex min-w-0 flex-1 items-center justify-between gap-4 text-sm leading-5',
          isRequesterOn ? 'cursor-default' : 'cursor-pointer'
        )}
      >
        <span
          className={cn(
            'wrap-break-word font-medium text-fg-primary',
            isRequesterOn ? 'max-w-1/2 opacity-50' : 'min-w-0'
          )}
        >
          {name}
        </span>
        <span
          className={cn(
            'wrap-break-word min-w-0 text-right text-[13px] leading-[18px]',
            isRequesterOn ? 'text-fg-secondary' : 'shrink-0 text-fg-muted'
          )}
        >
          {isRequesterOn
            ? getAlreadyOnLabel(requesterName, name)
            : getMemberCountLabel(memberCount)}
        </span>
      </label>
    </li>
  )
}

export default JoinRequestTeamOption
