import graphql from 'babel-plugin-relay/macro'
import {commitMutation} from 'react-relay'
import type {AddSlackAuthMutation as TAddSlackAuthMutation} from '../__generated__/AddSlackAuthMutation.graphql'
import type {StandardMutation} from '../types/relayMutations'

graphql`
  fragment AddSlackAuthMutation_team on AddSlackAuthPayload {
    user {
      ...MyNotifications_viewer
      teamMember(teamId: $teamId) {
        ...StageTimerModalEndTimeSlackToggle_teamMember
        integrations {
          slack {
            isActive
          }
        }
      }
    }
  }
`

const mutation = graphql`
  mutation AddSlackAuthMutation($code: ID!, $teamId: ID!) {
    addSlackAuth(code: $code, teamId: $teamId) {
      ...AddSlackAuthMutation_team @relay(mask: false)
    }
  }
`

const AddSlackAuthMutation: StandardMutation<TAddSlackAuthMutation> = (
  atmosphere,
  variables,
  {onError, onCompleted}
) => {
  return commitMutation<TAddSlackAuthMutation>(atmosphere, {
    mutation,
    variables,
    onCompleted,
    onError
  })
}

export default AddSlackAuthMutation
