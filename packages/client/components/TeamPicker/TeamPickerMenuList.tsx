import graphql from 'babel-plugin-relay/macro'
import type {ReactNode} from 'react'
import {useFragment} from 'react-relay'
import type {TeamPickerMenuList_teams$key} from '../../__generated__/TeamPickerMenuList_teams.graphql'
import useSearchFilter from '../../hooks/useSearchFilter'
import {MenuSearch} from '../../ui/Menu/MenuSearch'
import {MENU_SEARCH_THRESHOLD} from '../../ui/Menu/menuSearchThreshold'
import DropdownMenuLabel from '../DropdownMenuLabel'
import {EmptyDropdownMenuItemLabel} from '../EmptyDropdownMenuItemLabel'
import TeamPickerMenuItem from './TeamPickerMenuItem'

const ONE_ORG_ONLY_REASON = 'A meeting series can only include teams from the same organization'

export interface TeamPickerMenuListProps {
  teamsRef: TeamPickerMenuList_teams$key
  selectedTeamIds: readonly string[]
  onSelectTeam: (teamId: string) => void
  isMultiple?: boolean
  restrictToOneOrg?: boolean
  header?: ReactNode
  children?: ReactNode
}

const TeamPickerMenuList = (props: TeamPickerMenuListProps) => {
  const {
    teamsRef,
    selectedTeamIds,
    onSelectTeam,
    isMultiple = false,
    restrictToOneOrg,
    header,
    children
  } = props
  const teams = useFragment(
    graphql`
      fragment TeamPickerMenuList_teams on Team @relay(plural: true) {
        id
        name
        orgId
        organization {
          name
        }
      }
    `,
    teamsRef
  )
  const {query, filteredItems, onQueryChange} = useSearchFilter(teams, (team) => team.name)
  const isMultiOrg = new Set(teams.map(({orgId}) => orgId)).size > 1
  const lockedOrgId = restrictToOneOrg
    ? teams.find((team) => selectedTeamIds.includes(team.id))?.orgId
    : undefined

  return (
    <>
      {header && <DropdownMenuLabel className='mb-0 shrink-0'>{header}</DropdownMenuLabel>}
      {children && <div className='shrink-0'>{children}</div>}
      {teams.length > MENU_SEARCH_THRESHOLD && (
        <MenuSearch
          className='my-1 shrink-0'
          placeholder='Search teams'
          onChange={onQueryChange}
          value={query}
        />
      )}
      <div className='min-h-0 overflow-auto py-1'>
        {filteredItems.length === 0 && (
          <EmptyDropdownMenuItemLabel>No teams found!</EmptyDropdownMenuItemLabel>
        )}
        {filteredItems.map((team) => (
          <TeamPickerMenuItem
            key={team.id}
            teamName={team.name}
            orgName={isMultiOrg ? team.organization.name : null}
            isSelected={selectedTeamIds.includes(team.id)}
            isMultiple={isMultiple}
            disabledReason={
              lockedOrgId && team.orgId !== lockedOrgId ? ONE_ORG_ONLY_REASON : undefined
            }
            onSelect={() => onSelectTeam(team.id)}
          />
        ))}
      </div>
    </>
  )
}

export default TeamPickerMenuList
