import {commitMutation} from 'relay-runtime'
import useAddCommentMutationRequest, {
  type useAddCommentMutation as useAddCommentMutationType
} from '../../../__generated__/useAddCommentMutation.graphql'
import TeamHealthDemoAtmosphere from '../TeamHealthDemoAtmosphere'
import {getDemoDiscussionId} from '../teamHealthDemoMeetingFixture'
import {demoTopics} from '../teamHealthDemoTopics'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))

test('adds the visitor’s comment to a Team Health demo thread', async () => {
  const environment = new TeamHealthDemoAtmosphere()
  const discussionId = getDemoDiscussionId(demoTopics[0]!)
  const content = JSON.stringify({
    type: 'doc',
    content: [{type: 'paragraph', content: [{type: 'text', text: 'Let’s retry the release'}]}]
  })
  await new Promise<void>((resolve, reject) => {
    commitMutation<useAddCommentMutationType>(environment, {
      mutation: useAddCommentMutationRequest,
      variables: {comment: {content, discussionId, threadSortOrder: 1}},
      onCompleted: (_response, errors) => (errors ? reject(errors) : resolve()),
      onError: reject
    })
  })
  const {edges} = environment.db.getThread(discussionId).viewer.discussion!.thread
  expect(edges.at(-1)).toMatchObject({node: {content, discussionId}})
})
