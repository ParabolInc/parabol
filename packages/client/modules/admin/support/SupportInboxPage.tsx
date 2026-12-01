import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {SupportInboxPageQuery} from '../../../__generated__/SupportInboxPageQuery.graphql'

interface Props {
  queryRef: PreloadedQuery<SupportInboxPageQuery>
}

const query = graphql`
  query SupportInboxPageQuery(
    $filter: SupportInboxFilterEnum!
    $search: String
    $first: Int!
    $after: String
  ) {
    viewer {
      id
      preferredName
      picture
      supportInbox {
        openCount
        threads(filter: $filter, search: $search, first: $first, after: $after) {
          edges {
            node {
              id
            }
          }
        }
      }
    }
  }
`

const SupportInboxPage = ({queryRef}: Props) => {
  usePreloadedQuery<SupportInboxPageQuery>(query, queryRef)
  return null
}

export default SupportInboxPage
