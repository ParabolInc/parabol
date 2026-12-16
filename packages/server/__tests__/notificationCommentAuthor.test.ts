import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import getKysely from '../postgres/getKysely'
import {addMentionComment, send, setUpMentionTeam, tokenFor} from './notificationFixtures'

afterAll(() => getKysely().destroy())

const NOTIFICATION_AUTHORS = `
  query NotificationAuthors {
    viewer {
      notifications(first: 10) {
        edges {
          node {
            ... on NotifyDiscussionMentioned {
              authorId
              comment {
                isAnonymous
              }
            }
            ... on NotifyResponseReplied {
              authorId
              comment {
                isAnonymous
              }
            }
          }
        }
      }
    }
  }
`

const notificationAuthorsOf = async (userId: string) => {
  const {viewer} = await send(NOTIFICATION_AUTHORS, {}, {bearerToken: await tokenFor(userId)})
  return viewer.notifications.edges.map(({node}: {node: unknown}) => node)
}

test('a mention names the author only when the comment is not anonymous', async () => {
  const {owner, member, discussionId} = await setUpMentionTeam()
  await addMentionComment(owner, discussionId, [member], true)
  await addMentionComment(owner, discussionId, [member])

  const mentionAuthors = await notificationAuthorsOf(member.userId)

  expect(mentionAuthors).toHaveLength(2)
  expect(mentionAuthors).toContainEqual({authorId: null, comment: {isAnonymous: true}})
  expect(mentionAuthors).toContainEqual({authorId: owner.userId, comment: {isAnonymous: false}})
})

test('a reply to a response names the author only when the comment is not anonymous', async () => {
  const {owner, member, meetingId} = await setUpMentionTeam()
  const {id: memberResponseDiscussionId} = await getKysely()
    .selectFrom('Discussion')
    .select('id')
    .where('meetingId', '=', meetingId)
    .where('discussionTopicId', '=', TeamMemberId.join(owner.teamId, member.userId))
    .executeTakeFirstOrThrow()
  await addMentionComment(owner, memberResponseDiscussionId, [], true)
  await addMentionComment(owner, memberResponseDiscussionId, [])

  const replyAuthors = await notificationAuthorsOf(member.userId)

  expect(replyAuthors).toHaveLength(2)
  expect(replyAuthors).toContainEqual({authorId: null, comment: {isAnonymous: true}})
  expect(replyAuthors).toContainEqual({authorId: owner.userId, comment: {isAnonymous: false}})
})
