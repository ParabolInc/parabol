import {useId} from 'react'
import {Select} from '../../../../ui/Select/Select'
import {SelectContent} from '../../../../ui/Select/SelectContent'
import {SelectItem} from '../../../../ui/Select/SelectItem'
import {SelectTrigger} from '../../../../ui/Select/SelectTrigger'
import {SelectValue} from '../../../../ui/Select/SelectValue'
import type {ViewerTeam} from './integrationLoginTypes'

interface Props {
  label: string
  teams: readonly ViewerTeam[]
  value: string
  onChange: (teamId: string) => void
}

const TeamSelect = ({label, teams, value, onChange}: Props) => {
  const labelId = useId()
  return (
    <div className='mt-4'>
      <div id={labelId} className='mb-1.5 font-semibold text-sm leading-5'>
        {label}
      </div>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger
          aria-labelledby={labelId}
          className='h-9 w-full rounded-md text-base sm:text-sm'
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {teams.map((team) => (
            <SelectItem key={team.id} value={team.id}>
              {team.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

export default TeamSelect
