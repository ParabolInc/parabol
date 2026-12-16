import type {useAddCommentMutation$rawResponse} from '../../__generated__/useAddCommentMutation.graphql'

const addedCommentPayload = {
  addComment: {
    meetingId: 'meeting1',
    comment: {
      __typename: 'Comment',
      __isThreadable: 'Comment',
      id: 'comment1',
      authorId: 'user1',
      content:
        '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Ship it Friday"}]}]}',
      createdByUserNullable: {
        id: 'user1',
        picture: 'https://parabol.test/jo.png',
        preferredName: 'Jo'
      },
      discussionId: 'disc1',
      isActive: true,
      isViewerComment: true,
      reactjis: [],
      replies: [],
      threadParentId: null,
      threadSortOrder: 1,
      updatedAt: '2026-12-06T10:00:00.000Z'
    }
  }
} satisfies useAddCommentMutation$rawResponse

export default addedCommentPayload
