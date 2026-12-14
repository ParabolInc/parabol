import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {AzureDevOpsScopingSearchFilterMenuQuery} from '../__generated__/AzureDevOpsScopingSearchFilterMenuQuery.graphql'
import useSetScopingSearchState from '../hooks/useSetScopingSearchState'
import {getAzureDevOpsSharedProjects} from '../integrations/azureDevOps/azureDevOpsSharedProjects'
import {searchFiltersByKey} from '../integrations/platform/IntegrationSearchFilter'
import type {ScopingSearchState} from '../integrations/platform/ScopingSearchState'
import {cn} from '../ui/cn'
import {MenuItem} from '../ui/Menu/MenuItem'
import Checkbox from './Checkbox'
import DropdownMenuLabel from './DropdownMenuLabel'

interface Props {
  meetingId: string
  state: ScopingSearchState
  queryRef: PreloadedQuery<AzureDevOpsScopingSearchFilterMenuQuery>
  openFilterDialog?: () => void
}

const AzureDevOpsScopingSearchFilterMenu = (props: Props) => {
  const {meetingId, state, queryRef, openFilterDialog} = props
  const data = usePreloadedQuery<AzureDevOpsScopingSearchFilterMenuQuery>(
    graphql`
      query AzureDevOpsScopingSearchFilterMenuQuery($teamId: ID!) {
        viewer {
          teamMember(teamId: $teamId) {
            services {
              service
              ...azureDevOpsSharedProjects_service @relay(mask: false)
            }
          }
        }
      }
    `,
    queryRef
  )
  const {projects} = getAzureDevOpsSharedProjects(data.viewer.teamMember?.services)
  const {isAdvancedQuery, filters} = state
  const projectFilters = searchFiltersByKey(filters, 'project')
  const setSearchState = useSetScopingSearchState(meetingId, 'azureDevOps')
  const toggleAdvancedQuery = () => {
    setSearchState({isAdvancedQuery: !isAdvancedQuery, filters: []})
  }
  return (
    <>
      <MenuItem onSelect={(e) => e.preventDefault()} onClick={toggleAdvancedQuery}>
        <Checkbox className='-ml-2 mr-2' active={isAdvancedQuery} />
        <span className='font-semibold'>{'Use WIQL'}</span>
      </MenuItem>

      <DropdownMenuLabel className='border-b-0'>
        {projects.length > 0 ? 'Filter by project:' : 'No projects are shared with this team yet.'}
      </DropdownMenuLabel>
      {projects.map((project) => {
        const {id: projectId, name, organization, integrationRepoId} = project
        // a search saved before filters held ids names its projects instead
        const isProjectFilter = (value: string) => value === integrationRepoId || value === name
        const isSelected = projectFilters.some(isProjectFilter)
        const toggleProjectFilter = () => {
          const otherFilters = filters.filter(
            ({key, value}) => key !== 'project' || !isProjectFilter(value)
          )
          setSearchState({
            filters: isSelected
              ? otherFilters
              : [...otherFilters, {key: 'project', value: integrationRepoId}]
          })
        }
        return (
          <MenuItem
            key={projectId}
            className={cn(isAdvancedQuery && 'opacity-50')}
            onSelect={(e) => e.preventDefault()}
            onClick={isAdvancedQuery ? undefined : toggleProjectFilter}
            isDisabled={isAdvancedQuery}
          >
            <Checkbox className='-ml-2 mr-2' active={isSelected} disabled={isAdvancedQuery} />
            {organization} / {name}
          </MenuItem>
        )
      })}
      {openFilterDialog && (
        <MenuItem onSelect={openFilterDialog} className='font-semibold text-accent'>
          {projects.length > 0 ? 'Change shared projects' : 'Choose projects'}
        </MenuItem>
      )}
    </>
  )
}

export default AzureDevOpsScopingSearchFilterMenu
