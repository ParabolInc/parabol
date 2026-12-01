import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {StaffThreadViewQuery} from '../../../__generated__/StaffThreadViewQuery.graphql'

interface Props {
  queryRef: PreloadedQuery<StaffThreadViewQuery>
}

const query = graphql`
  query StaffThreadViewQuery($threadId: ID!) {
    viewer {
      supportThread(id: $threadId) {
        id
        subject
      }
    }
  }
`

const StaffThreadView = ({queryRef}: Props) => {
  usePreloadedQuery<StaffThreadViewQuery>(query, queryRef)
  return null
}

export default StaffThreadView
