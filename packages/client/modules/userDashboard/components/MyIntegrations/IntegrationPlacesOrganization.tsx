import {useId} from 'react'
import {Checkbox} from '../../../../ui/Checkbox/Checkbox'
import {Select} from '../../../../ui/Select/Select'
import {SelectContent} from '../../../../ui/Select/SelectContent'
import {SelectItem} from '../../../../ui/Select/SelectItem'
import {SelectTrigger} from '../../../../ui/Select/SelectTrigger'
import {SelectValue} from '../../../../ui/Select/SelectValue'
import type {ViewerOrganization, ViewerTeam} from './integrationLoginTypes'
import {
  INTEGRATION_ORG_USE_LABELS,
  type IntegrationOrgUse,
  isIntegrationOrgUse
} from './integrationOrgUse'

interface Props {
  organization: ViewerOrganization
  /** The viewer's teams in this organization */
  teams: readonly ViewerTeam[]
  orgUse: IntegrationOrgUse
  onOrgUseChange: (orgUse: IntegrationOrgUse) => void
  selectedTeamIds: ReadonlySet<string>
  onTeamToggle: (teamId: string) => void
  /** The other login that has each organization or team today */
  holderNameByPlaceId: Record<string, string>
  isDisabled: boolean
}

const holderClassName = 'block truncate text-fg-secondary text-xs'

const IntegrationPlacesOrganization = (props: Props) => {
  const {organization, teams, orgUse, onOrgUseChange, selectedTeamIds, onTeamToggle} = props
  const {holderNameByPlaceId, isDisabled} = props
  const nameId = useId()
  const orgHolderName = holderNameByPlaceId[organization.id]
  const orgUses = (['none', 'all', 'some'] as const).filter(
    (candidate) => candidate !== 'some' || teams.length > 0
  )
  return (
    <div>
      <div className='flex min-h-11 items-center gap-3'>
        <div className='min-w-0 flex-1'>
          <span id={nameId} className='block truncate font-semibold'>
            {organization.name}
          </span>
          {orgHolderName && <span className={holderClassName}>Uses {orgHolderName}</span>}
        </div>
        <Select
          value={orgUse}
          onValueChange={(value) => isIntegrationOrgUse(value) && onOrgUseChange(value)}
          disabled={isDisabled}
        >
          <SelectTrigger
            aria-labelledby={nameId}
            className='h-9 w-[150px] shrink-0 rounded-md text-base sm:w-44 sm:text-sm'
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {orgUses.map((candidate) => (
              <SelectItem key={candidate} value={candidate}>
                {INTEGRATION_ORG_USE_LABELS[candidate]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {orgUse === 'some' &&
        teams.map((team) => (
          <label key={team.id} className='flex min-h-8 cursor-pointer items-center gap-2.5 pl-4'>
            <Checkbox
              checked={selectedTeamIds.has(team.id)}
              onCheckedChange={() => onTeamToggle(team.id)}
              disabled={isDisabled}
            />
            <span className='min-w-0 flex-1'>
              <span className='block truncate'>{team.name}</span>
              {holderNameByPlaceId[team.id] && (
                <span className={holderClassName}>Uses {holderNameByPlaceId[team.id]}</span>
              )}
            </span>
          </label>
        ))}
    </div>
  )
}

export default IntegrationPlacesOrganization
