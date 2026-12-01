import graphql from 'babel-plugin-relay/macro'
import {useMemo} from 'react'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import {EmptyDropdownMenuItemLabel} from '~/components/EmptyDropdownMenuItemLabel'
import useSearchFilter from '~/hooks/useSearchFilter'
import type {TaskFooterUserAssigneeMenuQuery} from '../../../../__generated__/TaskFooterUserAssigneeMenuQuery.graphql'
import DropdownMenuLabel from '../../../../components/DropdownMenuLabel'
import MenuAvatar from '../../../../components/MenuAvatar'
import avatarUser from '../../../../styles/theme/images/avatar-user.svg'
import {MenuItem} from '../../../../ui/Menu/MenuItem'
import {MenuSearch} from '../../../../ui/Menu/MenuSearch'

export interface AssigneeUser {
  id: string
  picture: string
  preferredName: string
}

interface Props {
  queryRef: PreloadedQuery<TaskFooterUserAssigneeMenuQuery>
  ownerId: string | null
  onAssign: (user: AssigneeUser) => void
}

const gqlQuery = graphql`
  query TaskFooterUserAssigneeMenuQuery($teamId: ID!) @raw_response_type {
    viewer {
      id
      team(teamId: $teamId) {
        teamId: id
        teamMembers(sortBy: "preferredName") {
          id
          user {
            id
            picture
            preferredName
          }
        }
      }
    }
  }
`
const TaskFooterUserAssigneeMenu = (props: Props) => {
  const {queryRef, ownerId, onAssign} = props
  const data = usePreloadedQuery<TaskFooterUserAssigneeMenuQuery>(gqlQuery, queryRef)
  const {viewer} = data
  const {team} = viewer
  const teamMembers = team?.teamMembers || []
  const assignees = useMemo(
    () => teamMembers.filter(({user}) => user.id !== ownerId),
    [ownerId, teamMembers]
  )

  const {
    query,
    filteredItems: matchedAssignees,
    onQueryChange
  } = useSearchFilter(assignees, (assignee) => assignee.user.preferredName)

  if (!team) return null
  return (
    <>
      <DropdownMenuLabel>Assign to:</DropdownMenuLabel>
      {assignees.length > 5 && (
        <MenuSearch placeholder='Search team members' onChange={onQueryChange} value={query} />
      )}
      {query && matchedAssignees.length === 0 && (
        <EmptyDropdownMenuItemLabel key='no-results'>
          No team members found!
        </EmptyDropdownMenuItemLabel>
      )}
      {matchedAssignees.map((assignee) => {
        return (
          <MenuItem key={assignee.id} onClick={() => onAssign(assignee.user)}>
            <MenuAvatar
              alt={assignee.user.preferredName}
              src={assignee.user.picture || avatarUser}
            />
            <div className='overflow-hidden text-ellipsis whitespace-nowrap'>
              {assignee.user.preferredName}
            </div>
          </MenuItem>
        )
      })}
    </>
  )
}

export default TaskFooterUserAssigneeMenu
