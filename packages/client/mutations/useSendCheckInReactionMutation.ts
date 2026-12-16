import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useSendCheckInReactionMutation as TSendCheckInReactionMutation} from '../__generated__/useSendCheckInReactionMutation.graphql'
import type {useSendCheckInReactionMutation_payload$data} from '../__generated__/useSendCheckInReactionMutation_payload.graphql'
import type {OnNextHandler} from '../types/relayMutations'

graphql`
  fragment useSendCheckInReactionMutation_payload on SendCheckInReactionPayload {
    reaction
    user {
      id
      preferredName
    }
  }
`

const mutation = graphql`
  mutation useSendCheckInReactionMutation($meetingId: ID!, $reaction: CheckInReactionEnum!) {
    sendCheckInReaction(meetingId: $meetingId, reaction: $reaction) {
      ...useSendCheckInReactionMutation_payload @relay(mask: false)
    }
  }
`

// nothing keeps a reaction, so everyone else's stage floats it the moment it arrives
export const sendCheckInReactionMeetingOnNext: OnNextHandler<
  useSendCheckInReactionMutation_payload$data
> = (payload, {atmosphere}) => {
  const {reaction, user} = payload
  atmosphere.eventEmitter.emit('checkInReaction', {reaction, senderName: user.preferredName})
}

const useSendCheckInReactionMutation = () => {
  const [commit, submitting] = useMutation<TSendCheckInReactionMutation>(mutation)
  const execute = (config: UseMutationConfig<TSendCheckInReactionMutation>) =>
    // the sender's own reaction already floated, and a lost one isn't worth interrupting anyone for
    commit({onError: () => {}, ...config})
  return [execute, submitting] as const
}

export default useSendCheckInReactionMutation
