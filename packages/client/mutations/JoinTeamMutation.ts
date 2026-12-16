import graphql from 'babel-plugin-relay/macro'
import {commitMutation} from 'react-relay'
import type {JoinTeamMutation as TJoinTeamMutation} from '../__generated__/JoinTeamMutation.graphql'
import type {JoinTeamMutation_team$data} from '../__generated__/JoinTeamMutation_team.graphql'
import type {OnNextHandler, StandardMutation} from '../types/relayMutations'

graphql`
  fragment JoinTeamMutation_team on JoinTeamPayload {
    team {
      id
      name
    }
    teamMember {
      ...DashboardAvatar_teamMember
      id
      user {
        id
        preferredName
      }
    }
  }
`

const mutation = graphql`
  mutation JoinTeamMutation($teamId: ID!) {
    joinTeam(teamId: $teamId) {
      ...JoinTeamMutation_team @relay(mask: false) @alias
      # the joiner's own team list, kept out of what teammates receive so their lists never change with it
      viewer {
        teams {
          id
        }
      }
      team {
        ...ViewerTeamsFrag_team
        sortOrder
      }
    }
  }
`

export const joinTeamTeamOnNext: OnNextHandler<JoinTeamMutation_team$data> = (
  payload,
  {atmosphere}
) => {
  const {team, teamMember} = payload
  const {viewerId} = atmosphere
  const {name: teamName} = team
  const {user} = teamMember
  const {id: userId, preferredName} = user

  if (userId !== viewerId) {
    atmosphere.eventEmitter.emit('addSnackbar', {
      key: `joinTeam:${team.id}:${userId}`,
      autoDismiss: 5,
      message: `${preferredName} just joined team ${teamName}`
    })
  }
}

const JoinTeamMutation: StandardMutation<TJoinTeamMutation> = (
  atmosphere,
  variables,
  {onError, onCompleted}
) => {
  return commitMutation<TJoinTeamMutation>(atmosphere, {
    mutation,
    variables,
    onCompleted,
    onError
  })
}

export default JoinTeamMutation
