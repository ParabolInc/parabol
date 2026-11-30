import {randomUUID} from 'node:crypto'
import getKysely from '../postgres/getKysely'
import {connectGraphQLSocket, persistQuery, sendPublic, signUp} from './common'

const DOC = JSON.stringify({
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text: 'hello'}]}]
})

const ADD_COMMENT = `
  mutation WsReceiptAddComment($comment: AddCommentInput!) {
    addComment(comment: $comment) {
      comment {
        id
      }
    }
  }
`

const ADD_COMMENT_DEFERRED = `
  mutation WsReceiptAddCommentDeferred($comment: AddCommentInput!) {
    addComment(comment: $comment) {
      comment {
        id
        ... @defer {
          content
        }
      }
    }
  }
`

const TEAM_NAME = `
  query WsReceiptTeamName($teamId: ID!) {
    viewer {
      team(teamId: $teamId) {
        name
      }
    }
  }
`

const startDiscussion = async () => {
  const {cookie, teamId} = await signUp()
  const started = await sendPublic({
    query: `
      mutation WsReceiptStartTeamPrompt($teamId: ID!) {
        startTeamPrompt(teamId: $teamId) {
          meeting {
            id
          }
        }
      }
    `,
    variables: {teamId},
    cookie
  })
  const meetingId = started.data.startTeamPrompt.meeting.id as string
  await sendPublic({
    query: `
      mutation WsReceiptJoinMeeting($meetingId: ID!) {
        joinMeeting(meetingId: $meetingId) {
          meetingId
        }
      }
    `,
    variables: {meetingId},
    cookie
  })
  const {id: discussionId} = await getKysely()
    .selectFrom('Discussion')
    .select('id')
    .where('meetingId', '=', meetingId)
    .executeTakeFirstOrThrow()
  const token = cookie.split('__Host-Http-authToken=')[1]!.split(';')[0]!
  return {teamId, token, discussionId}
}

const sendWithAckId = async (token: string, query: string, variables: Record<string, unknown>) => {
  const docId = await persistQuery(query)
  const id = randomUUID()
  const ackId = randomUUID()
  const {socket, messages, waitFor} = await connectGraphQLSocket(token)
  socket.send(
    JSON.stringify({
      id,
      type: 'subscribe',
      payload: {query: '', docId, variables, extensions: {ackId}}
    })
  )
  await waitFor((message) => message.id === id && ['complete', 'error'].includes(message.type))
  socket.close()
  const isReceipt = ({type, payload}: (typeof messages)[number]) =>
    type === 'ping' && payload?.ackId === ackId
  const receiptIndex = messages.findIndex(isReceipt)
  const replyIndex = messages.findIndex((message) => message.id === id && message.type === 'next')
  return {receiptIndex, replyIndex, receiptCount: messages.filter(isReceipt).length}
}

test.each([
  ['a mutation', ADD_COMMENT],
  ['a mutation with deferred fields', ADD_COMMENT_DEFERRED]
])('the server sends one receipt for %s before it replies', async (_, query) => {
  const {token, discussionId} = await startDiscussion()
  const {receiptIndex, replyIndex, receiptCount} = await sendWithAckId(token, query, {
    comment: {content: DOC, discussionId, threadSortOrder: 0}
  })
  expect(receiptCount).toBe(1)
  expect(replyIndex).toBeGreaterThan(receiptIndex)
})

test('the server sends no receipt for a query', async () => {
  const {teamId, token} = await startDiscussion()
  const {receiptIndex, replyIndex} = await sendWithAckId(token, TEAM_NAME, {teamId})
  expect(replyIndex).toBeGreaterThan(-1)
  expect(receiptIndex).toBe(-1)
})
