import graphql from 'babel-plugin-relay/macro'
import {useMemo} from 'react'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {AddSupportPersonMenuQuery} from '../../../__generated__/AddSupportPersonMenuQuery.graphql'
import {EmptyDropdownMenuItemLabel} from '../../../components/EmptyDropdownMenuItemLabel'
import useSearchFilter from '../../../hooks/useSearchFilter'
import {MenuItem} from '../../../ui/Menu/MenuItem'
import {MenuSearch} from '../../../ui/Menu/MenuSearch'
import getAddableSupportPeople from './getAddableSupportPeople'
import SupportThreadPersonRow from './SupportThreadPersonRow'

const MAX_PEOPLE_SHOWN = 50

interface Props {
  queryRef: PreloadedQuery<AddSupportPersonMenuQuery>
  memberUserIds: readonly string[]
  onAdd: (userId: string) => void
}

const query = graphql`
  query AddSupportPersonMenuQuery($orgId: ID!) {
    viewer {
      organization(orgId: $orgId) {
        name
        organizationUsers {
          edges {
            node {
              id
              role
              user {
                id
                preferredName
                email
                picture
              }
            }
          }
        }
      }
    }
  }
`

const AddSupportPersonMenu = ({queryRef, memberUserIds, onAdd}: Props) => {
  const data = usePreloadedQuery<AddSupportPersonMenuQuery>(query, queryRef)
  const {organization} = data.viewer
  const organizationUsers = organization?.organizationUsers
  const addablePeople = useMemo(() => {
    const people = (organizationUsers?.edges ?? []).map(({node}) => ({
      userId: node.user.id,
      name: node.user.preferredName,
      email: node.user.email,
      picture: node.user.picture,
      orgRole: node.role ?? null
    }))
    return getAddableSupportPeople(people, memberUserIds)
  }, [organizationUsers, memberUserIds])
  const {
    query: search,
    filteredItems,
    onQueryChange
  } = useSearchFilter(addablePeople, ({name, email}) => `${name} ${email}`)
  if (!organization) return null
  const {name: orgName} = organization
  const searchText = search.trim()
  const shownPeople = filteredItems.slice(0, MAX_PEOPLE_SHOWN)
  return (
    <>
      <MenuSearch
        placeholder={`Search people in ${orgName}`}
        onChange={onQueryChange}
        value={search}
      />
      {shownPeople.length === 0 && (
        <EmptyDropdownMenuItemLabel>
          {searchText ? `No people match “${searchText}”.` : `No one else in ${orgName}.`}
        </EmptyDropdownMenuItemLabel>
      )}
      {shownPeople.map(({userId, name, email, picture, orgRole}) => (
        <MenuItem key={userId} onSelect={() => onAdd(userId)}>
          <SupportThreadPersonRow name={name} picture={picture} email={email} orgRole={orgRole} />
        </MenuItem>
      ))}
    </>
  )
}

export default AddSupportPersonMenu
