import {randomUUID} from 'node:crypto'
import type {ExecutionResult} from 'graphql'
import {createClient} from 'graphql-ws'
import getKysely from '../postgres/getKysely'
import getPubSub from '../utils/getPubSub'
import getRedis from '../utils/getRedis'
import runMutationOnce from '../utils/runMutationOnce'
import {connectGraphQLSocket, HOST, persistQuery, sendPublic, signUp, WS_PROTOCOL} from './common'

const DOC = JSON.stringify({
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text: 'hello'}]}]
})

const ADD_COMMENT = `
  mutation WsReplayAddComment($comment: AddCommentInput!) {
    addComment(comment: $comment) {
      comment {
        id
      }
    }
  }
`

const ADD_COMMENT_DEFERRED = `
  mutation WsReplayAddCommentDeferred($comment: AddCommentInput!) {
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
  query WsReplayTeamName($teamId: ID!) {
    viewer {
      team(teamId: $teamId) {
        name
      }
    }
  }
`

const TEAM_NAMES = `
  subscription WsReplayTeamNames {
    teamSubscription {
      fieldName
      UpdateTeamNamePayload {
        team {
          name
        }
      }
    }
  }
`

const UPDATE_TEAM_NAME = `
  mutation WsReplayUpdateTeamName($updatedTeam: UpdatedTeamInput!) {
    updateTeamName(updatedTeam: $updatedTeam) {
      team {
        id
      }
    }
  }
`

const UPDATE_DRAG_LOCATION = `
  mutation WsReplayUpdateDragLocation($input: UpdateDragLocationInput!) {
    updateDragLocation(input: $input)
  }
`

const tokenFromCookie = (cookie: string) =>
  cookie.split('__Host-Http-authToken=')[1]!.split(';')[0]!

const startDiscussion = async () => {
  const {cookie, teamId, userId} = await signUp()
  const started = await sendPublic({
    query: `
      mutation WsReplayStartTeamPrompt($teamId: ID!) {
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
      mutation WsReplayJoinMeeting($meetingId: ID!) {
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
  return {cookie, teamId, userId, meetingId, token: tokenFromCookie(cookie), discussionId}
}

const newComment = (discussionId: string) => ({
  comment: {content: DOC, discussionId, threadSortOrder: 0}
})

const countComments = async (discussionId: string) => {
  const {count} = await getKysely()
    .selectFrom('Comment')
    .select(({fn}) => fn.countAll<string>().as('count'))
    .where('discussionId', '=', discussionId)
    .executeTakeFirstOrThrow()
  return Number(count)
}

// each call opens its own socket, like the client does after a reconnect
const sendOperation = async (
  token: string,
  id: string,
  query: string,
  variables: Record<string, unknown>
) => {
  const docId = await persistQuery(query)
  const {socket, messages, waitFor} = await connectGraphQLSocket(token)
  socket.send(JSON.stringify({id, type: 'subscribe', payload: {query: '', docId, variables}}))
  await waitFor((message) => message.id === id && ['complete', 'error'].includes(message.type))
  socket.close()
  return messages.filter((message) => message.id === id && message.type !== 'complete')
}

const renameTeam = async (cookie: string, teamId: string, name: string) => {
  const renamed = await sendPublic({
    query: UPDATE_TEAM_NAME,
    variables: {updatedTeam: {id: teamId, name}},
    cookie
  })
  expect(renamed.errors).toBeUndefined()
}

test.each([
  ['a mutation', ADD_COMMENT, 1],
  ['a mutation with deferred fields', ADD_COMMENT_DEFERRED, 2]
])(
  '%s sent again with the same id runs once and gets the same replies',
  async (_, query, replyCount) => {
    const {token, discussionId} = await startDiscussion()
    const id = randomUUID()
    const firstReplies = await sendOperation(token, id, query, newComment(discussionId))
    const secondReplies = await sendOperation(token, id, query, newComment(discussionId))
    expect(firstReplies).toHaveLength(replyCount)
    expect(firstReplies[0]).toMatchObject({
      type: 'next',
      payload: {data: {addComment: {comment: {id: expect.any(String)}}}}
    })
    expect(secondReplies).toEqual(firstReplies)
    expect(await countComments(discussionId)).toBe(1)
  }
)

test('a mutation sent again while the first copy is still running runs once', async () => {
  const {token, discussionId} = await startDiscussion()
  const id = randomUUID()
  const [firstReplies, secondReplies] = await Promise.all([
    sendOperation(token, id, ADD_COMMENT, newComment(discussionId)),
    sendOperation(token, id, ADD_COMMENT, newComment(discussionId))
  ])
  expect(secondReplies).toEqual(firstReplies)
  expect(await countComments(discussionId)).toBe(1)
})

afterAll(async () => {
  const {publisher, subscriber} = getPubSub()
  await Promise.all([publisher.quit(), subscriber.quit(), getRedis().quit()])
})

test('a copy waiting on a slow first run hears from Redis the moment its reply is stored', async () => {
  const userId = randomUUID()
  const operationId = randomUUID()
  let finishFirstRun = (_result: ExecutionResult) => {}
  const firstReply = runMutationOnce(
    userId,
    operationId,
    () => new Promise<ExecutionResult>((resolve) => (finishFirstRun = resolve))
  )
  const runAgain = jest.fn()
  const secondReply = runMutationOnce(userId, operationId, runAgain)
  await new Promise((resolve) => setTimeout(resolve, 200))
  finishFirstRun({data: {addComment: {comment: {id: operationId}}}})
  expect(await secondReply).toEqual(await firstReply)
  expect(runAgain).not.toHaveBeenCalled()
})

test('a mutation that only reports presence is not remembered', async () => {
  const {token, teamId, userId, meetingId} = await startDiscussion()
  const id = randomUUID()
  const input = {
    id: randomUUID(),
    clientHeight: 900,
    clientWidth: 1400,
    meetingId,
    sourceId: randomUUID(),
    teamId
  }
  const firstReplies = await sendOperation(token, id, UPDATE_DRAG_LOCATION, {input})
  const secondReplies = await sendOperation(token, id, UPDATE_DRAG_LOCATION, {input})
  expect(firstReplies).toEqual([{id, type: 'next', payload: {data: {updateDragLocation: true}}}])
  expect(secondReplies).toEqual(firstReplies)
  expect(await getRedis().keys(`mutationRan:${userId}:*`)).toEqual([])
})

test('graphql-ws sends an unanswered mutation again with the same id, and it runs once', async () => {
  const {token, discussionId} = await startDiscussion()
  const docId = await persistQuery(ADD_COMMENT)
  const sentIds: string[] = []
  let socketCount = 0
  // the first socket drops before its reply arrives
  class DroppingWebSocket extends WebSocket {
    isDropping = socketCount++ === 0
    send(data: string) {
      const message = JSON.parse(data)
      if (message.type === 'subscribe') sentIds.push(message.id)
      super.send(data)
    }
    set onmessage(listener: ((event: MessageEvent) => void) | null) {
      super.onmessage = (event: MessageEvent) => {
        const message = JSON.parse(String(event.data))
        if (!this.isDropping || !message.id) {
          listener?.(event)
        } else if (message.type === 'complete') {
          this.close(4000, 'Dropped')
        }
      }
    }
  }
  const client = createClient({
    url: `${WS_PROTOCOL}://${HOST}/`,
    webSocketImpl: DroppingWebSocket,
    connectionParams: {token},
    generateID: () => randomUUID(),
    retryWait: async () => {}
  })
  const payload = {query: '', docId, variables: newComment(discussionId)}
  const replies: unknown[] = []
  for await (const reply of client.iterate(payload)) replies.push(reply)
  await client.dispose()
  expect(sentIds).toHaveLength(2)
  expect(sentIds[1]).toBe(sentIds[0])
  expect(replies).toHaveLength(1)
  expect(await countComments(discussionId)).toBe(1)
})

test('a mutation id that an older client numbered runs every time', async () => {
  const {token, discussionId} = await startDiscussion()
  await sendOperation(token, '1', ADD_COMMENT, newComment(discussionId))
  await sendOperation(token, '1', ADD_COMMENT, newComment(discussionId))
  expect(await countComments(discussionId)).toBe(2)
})

test("another user's mutation with the same id runs on its own", async () => {
  const [owner, stranger] = await Promise.all([startDiscussion(), startDiscussion()])
  const id = randomUUID()
  const ownerReplies = await sendOperation(
    owner.token,
    id,
    ADD_COMMENT,
    newComment(owner.discussionId)
  )
  const strangerReplies = await sendOperation(
    stranger.token,
    id,
    ADD_COMMENT,
    newComment(stranger.discussionId)
  )
  expect(strangerReplies).not.toEqual(ownerReplies)
  expect(await countComments(owner.discussionId)).toBe(1)
  expect(await countComments(stranger.discussionId)).toBe(1)
})

test('a query sent again with the same id runs again', async () => {
  const {cookie, teamId} = await signUp()
  const token = tokenFromCookie(cookie)
  const id = randomUUID()
  const firstName = `Before ${id}`
  const secondName = `After ${id}`
  await renameTeam(cookie, teamId, firstName)
  const [firstReply] = await sendOperation(token, id, TEAM_NAME, {teamId})
  await renameTeam(cookie, teamId, secondName)
  const [secondReply] = await sendOperation(token, id, TEAM_NAME, {teamId})
  expect(firstReply?.payload.data.viewer.team.name).toBe(firstName)
  expect(secondReply?.payload.data.viewer.team.name).toBe(secondName)
})

test('a subscription started again with the same id gets live events', async () => {
  const {cookie, teamId} = await signUp()
  const token = tokenFromCookie(cookie)
  const docId = await persistQuery(TEAM_NAMES)
  const id = randomUUID()
  const receiveRename = async (name: string) => {
    const {socket, waitFor} = await connectGraphQLSocket(token)
    socket.send(
      JSON.stringify({
        id,
        type: 'subscribe',
        payload: {query: '', docId, extensions: {ackId: id}}
      })
    )
    await waitFor(({type, payload}) => type === 'ping' && payload?.ackId === id)
    await renameTeam(cookie, teamId, name)
    const event = await waitFor((message) => message.id === id && message.type === 'next')
    socket.close()
    return event.payload.data.teamSubscription.UpdateTeamNamePayload.team.name
  }
  expect(await receiveRename(`First ${id}`)).toBe(`First ${id}`)
  expect(await receiveRename(`Second ${id}`)).toBe(`Second ${id}`)
})
