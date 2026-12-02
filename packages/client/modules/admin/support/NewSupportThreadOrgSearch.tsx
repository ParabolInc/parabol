import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {NewSupportThreadOrgSearchQuery} from '../../../__generated__/NewSupportThreadOrgSearchQuery.graphql'
import getCaughtErrorMessage from '../../../utils/relay/getCaughtErrorMessage'
import NewSupportThreadOrgResult, {type PickedSupportOrg} from './NewSupportThreadOrgResult'

interface Props {
  queryRef: PreloadedQuery<NewSupportThreadOrgSearchQuery>
  pickedOrgId: string | null
  onPick: (org: PickedSupportOrg) => void
}

const query = graphql`
  query NewSupportThreadOrgSearchQuery($search: String!, $first: Int!) {
    viewer {
      supportOrganizations(search: $search, first: $first) @catch {
        id
        ...NewSupportThreadOrgResult_organization
      }
    }
  }
`

const NewSupportThreadOrgSearch = ({queryRef, pickedOrgId, onPick}: Props) => {
  const data = usePreloadedQuery<NewSupportThreadOrgSearchQuery>(query, queryRef)
  const organizationsResult = data.viewer.supportOrganizations
  const errorMessage = getCaughtErrorMessage(organizationsResult)
  if (errorMessage) return <p className='m-0 text-fg-secondary text-sm'>{errorMessage}</p>
  const organizations = organizationsResult.ok ? (organizationsResult.value ?? []) : []
  if (organizations.length === 0) {
    return (
      <p className='m-0 break-words text-fg-secondary text-sm'>
        {`No organization matches “${queryRef.variables.search}”.`}
      </p>
    )
  }
  return (
    <ul className='m-0 max-h-60 list-none overflow-y-auto rounded-md border border-hairline p-0'>
      {organizations.map((organization) => (
        <li key={organization.id} className='border-hairline border-b last:border-b-0'>
          <NewSupportThreadOrgResult
            organization={organization}
            isPicked={organization.id === pickedOrgId}
            onPick={onPick}
          />
        </li>
      ))}
    </ul>
  )
}

export default NewSupportThreadOrgSearch
