import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {NewSupportThreadOrgSearchQuery} from '../../../__generated__/NewSupportThreadOrgSearchQuery.graphql'
import NewSupportThreadNotice from './NewSupportThreadNotice'
import NewSupportThreadOrgResult from './NewSupportThreadOrgResult'

interface Props {
  queryRef: PreloadedQuery<NewSupportThreadOrgSearchQuery>
  pickedOrgId: string | null
  onPick: (orgId: string) => void
}

const query = graphql`
  query NewSupportThreadOrgSearchQuery($search: String!, $first: Int!) {
    viewer {
      search(query: $search, first: $first, type: organization) {
        edges {
          node {
            __typename
            ... on Organization {
              id
              ...NewSupportThreadOrgResult_organization
            }
          }
        }
      }
    }
  }
`

const NewSupportThreadOrgSearch = ({queryRef, pickedOrgId, onPick}: Props) => {
  const data = usePreloadedQuery<NewSupportThreadOrgSearchQuery>(query, queryRef)
  const organizations = data.viewer.search.edges.flatMap(({node}) =>
    node.__typename === 'Organization' ? [node] : []
  )
  if (organizations.length === 0) {
    return (
      <NewSupportThreadNotice text={`No organization matches “${queryRef.variables.search}”.`} />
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
