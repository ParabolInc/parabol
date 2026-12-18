import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useSendIcebreakerReactionMutation as TSendIcebreakerReactionMutation} from '../__generated__/useSendIcebreakerReactionMutation.graphql'
import type {useSendIcebreakerReactionMutation_payload$data} from '../__generated__/useSendIcebreakerReactionMutation_payload.graphql'
import type {OnNextHandler} from '../types/relayMutations'

graphql`
  fragment useSendIcebreakerReactionMutation_payload on SendIcebreakerReactionPayload {
    reactji
    user {
      id
      preferredName
    }
  }
`

const mutation = graphql`
  mutation useSendIcebreakerReactionMutation($meetingId: ID!, $reactji: String!) {
    sendIcebreakerReaction(meetingId: $meetingId, reactji: $reactji) {
      ...useSendIcebreakerReactionMutation_payload @relay(mask: false)
    }
  }
`

// nothing keeps a reaction, so everyone else's stage floats it the moment it arrives
export const sendIcebreakerReactionMeetingOnNext: OnNextHandler<
  useSendIcebreakerReactionMutation_payload$data
> = (payload, {atmosphere}) => {
  const {reactji, user} = payload
  atmosphere.eventEmitter.emit('icebreakerReaction', {reactji, senderName: user.preferredName})
}

const useSendIcebreakerReactionMutation = () => {
  const [commit, submitting] = useMutation<TSendIcebreakerReactionMutation>(mutation)
  const execute = (config: UseMutationConfig<TSendIcebreakerReactionMutation>) =>
    // the sender's own reaction already floated, and a lost one isn't worth interrupting anyone for
    commit({onError: () => {}, ...config})
  return [execute, submitting] as const
}

export default useSendIcebreakerReactionMutation
