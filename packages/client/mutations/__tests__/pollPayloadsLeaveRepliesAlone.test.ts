import MeetingSubscriptionArtifact from '../../__generated__/MeetingSubscription.graphql'
import useClosePollMutationArtifact from '../../__generated__/useClosePollMutation.graphql'
import useDeletePollMutationArtifact from '../../__generated__/useDeletePollMutation.graphql'
import useVotePollMutationArtifact from '../../__generated__/useVotePollMutation.graphql'

type SelectionNode = {
  kind?: string
  name?: string
  selections?: readonly SelectionNode[]
}

const POLL_PAYLOAD_TYPES = ['ClosePollPayload', 'DeletePollPayload', 'VotePollPayload']

const selectsReplies = (node: SelectionNode): boolean =>
  node.name === 'replies' || (node.selections ?? []).some(selectsReplies)

const findPayloadFields = (node: SelectionNode): SelectionNode[] => {
  const isPayloadField = node.kind === 'LinkedField' && POLL_PAYLOAD_TYPES.includes(node.name ?? '')
  const nested = (node.selections ?? []).flatMap(findPayloadFields)
  return isPayloadField ? [node, ...nested] : nested
}

test.each([
  ['useClosePollMutation', useClosePollMutationArtifact],
  ['useDeletePollMutation', useDeletePollMutationArtifact],
  ['useVotePollMutation', useVotePollMutationArtifact]
])("%s never selects replies, which the server sends empty for a payload's poll", (_, artifact) => {
  expect(selectsReplies(artifact.operation as SelectionNode)).toBe(false)
})

test('MeetingSubscription never selects replies for a closed, deleted or voted poll', () => {
  const payloadFields = findPayloadFields(MeetingSubscriptionArtifact.operation as SelectionNode)
  expect(payloadFields.map(({name}) => name).sort()).toEqual(POLL_PAYLOAD_TYPES)
  expect(payloadFields.filter(selectsReplies)).toEqual([])
})
