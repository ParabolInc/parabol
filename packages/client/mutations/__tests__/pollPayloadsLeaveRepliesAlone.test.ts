import {createOperationDescriptor, Environment, Network, RecordSource, Store} from 'relay-runtime'
import closePoll from '../../__generated__/useClosePollMutation.graphql'
import deletePoll from '../../__generated__/useDeletePollMutation.graphql'
import votePoll from '../../__generated__/useVotePollMutation.graphql'

test.each([
  ['votePoll', votePoll],
  ['closePoll', closePoll],
  ['deletePoll', deletePoll]
] as const)('%s updates the card without losing its replies', (field, mutation) => {
  const source = new RecordSource({
    poll1: {__id: 'poll1', __typename: 'Poll', id: 'poll1', replies: {__refs: ['reply1']}},
    reply1: {__id: 'reply1', __typename: 'Comment', id: 'reply1'}
  })
  const environment = new Environment({
    network: Network.create(async () => ({data: {}})),
    store: new Store(source)
  })
  const operation = createOperationDescriptor(mutation, {pollId: 'poll1', optionIds: []})
  const title = field === 'deletePoll' ? '[deleted]' : 'Ship it?'
  environment.commitPayload(operation, {
    [field]: {
      poll: {
        id: 'poll1',
        title,
        discussionId: 'discussion1',
        pollAuthorId: 'author',
        allowMultiple: false,
        isAnonymous: false,
        hideResults: false,
        closedAt: field === 'closePoll' ? '2026-12-19T10:00:00Z' : null,
        closedBy: null,
        deletedAt: field === 'deletePoll' ? '2026-12-19T10:00:00Z' : null,
        viewerOptionIds: [],
        voters: [],
        options: [],
        // Only the discussion query populates replies. A mutation would return an empty list.
        replies: []
      }
    }
  })
  expect(source.get('poll1')).toMatchObject({title, replies: {__refs: ['reply1']}})
})
