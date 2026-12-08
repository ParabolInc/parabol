import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import {CipherId} from '../utils/CipherId'
import {createPage, sendPublic, signUp} from './common'
import {createPersonalAccessToken} from './mcpClient'
import {
  ADD_TEAM,
  ARCHIVE_TEAM,
  type Auth,
  insertNotifications,
  removeFromEveryTeam,
  send,
  setUpMentionTeam,
  startTeamPrompt,
  type TestUser,
  tokenFor
} from './notificationFixtures'
import {insertTimelineEvents} from './scopedNotificationRows'

afterAll(async () => {
  await getKysely().destroy()
})

const TIMELINE_EVENT = `
  query HistoryTimelineEvent($id: ID!) {
    viewer {
      timelineEvent(id: $id) {
        __typename
        id
        team {
          isArchived
        }
        ... on TimelineEventTeamPromptComplete {
          meeting {
            name
            meetingMembers {
              id
            }
            summaryPage {
              id
              title
              createdAt
              access {
                viewer
              }
            }
          }
        }
      }
    }
  }
`

const SUMMARY_PAGE_CONTENT = `
  query HistoryTimelineEventSummaryContent($id: ID!) {
    viewer {
      timelineEvent(id: $id) {
        ... on TimelineEventTeamPromptComplete {
          meeting {
            summaryPage {
              title
              content
            }
          }
        }
      }
    }
  }
`

type SummaryPageData = {
  id: string
  title: string | null
  createdAt: string | null
  access: {viewer: string | null}
}
type TimelineEventData = {
  __typename: string
  id: string
  team: {isArchived: boolean}
  meeting: {name: string; meetingMembers: {id: string}[]; summaryPage: SummaryPageData | null}
} | null

const timelineEventOf = async (id: string, auth: Auth): Promise<TimelineEventData> =>
  (await send(TIMELINE_EVENT, {id}, auth)).viewer.timelineEvent

const meetingRow = (user: TestUser, teamId = user.teamId) =>
  ({createdAt: '2026-12-07T12:00:00.000000Z', teamId, orgId: user.orgId}) as const

const setUpOwnMeetingEvent = async () => {
  const viewer = await signUp()
  const meetingId = await startTeamPrompt(viewer)
  const [timelineEventId] = await insertTimelineEvents(viewer.userId, meetingId, [
    meetingRow(viewer)
  ])
  return {viewer, meetingId, timelineEventId: timelineEventId!}
}

const setSummaryPage = async (meetingId: string, summaryPageId: string) => {
  await getKysely()
    .updateTable('NewMeeting')
    .set({summaryPageId: CipherId.fromClient(summaryPageId)[0]})
    .where('id', '=', meetingId)
    .execute()
}

const setPageTitle = async (pageId: string, title: string) => {
  await getKysely()
    .updateTable('Page')
    .set({title})
    .where('id', '=', CipherId.fromClient(pageId)[0])
    .execute()
}

test('returns your own past meeting by id', async () => {
  const {viewer, timelineEventId} = await setUpOwnMeetingEvent()

  const timelineEvent = await timelineEventOf(timelineEventId, {cookie: viewer.cookie})

  expect(timelineEvent).toMatchObject({
    __typename: 'TimelineEventTeamPromptComplete',
    id: timelineEventId,
    meeting: {name: expect.any(String)}
  })
})

test("another person's event is null", async () => {
  const {owner, member, meetingId} = await setUpMentionTeam()
  const [memberEventId] = await insertTimelineEvents(member.userId, meetingId, [meetingRow(owner)])

  const timelineEvent = await timelineEventOf(memberEventId!, {cookie: owner.cookie})

  expect(timelineEvent).toBeNull()
})

test('a team you left is null', async () => {
  const {viewer, timelineEventId} = await setUpOwnMeetingEvent()
  await removeFromEveryTeam(viewer.userId)

  const timelineEvent = await timelineEventOf(timelineEventId, {
    bearerToken: await tokenFor(viewer.userId)
  })

  expect(timelineEvent).toBeNull()
})

test('an archived event is null', async () => {
  const viewer = await signUp()
  const meetingId = await startTeamPrompt(viewer)
  const [archivedEventId] = await insertTimelineEvents(viewer.userId, meetingId, [
    {...meetingRow(viewer), isActive: false}
  ])

  const timelineEvent = await timelineEventOf(archivedEventId!, {cookie: viewer.cookie})

  expect(timelineEvent).toBeNull()
})

test('a joined-Parabol event is null', async () => {
  const viewer = await signUp()
  const meetingId = await startTeamPrompt(viewer)
  const [joinedEventId] = await insertTimelineEvents(viewer.userId, meetingId, [
    {...meetingRow(viewer), type: 'joinedParabol'}
  ])

  const timelineEvent = await timelineEventOf(joinedEventId!, {cookie: viewer.cookie})

  expect(timelineEvent).toBeNull()
})

test('a notification id is null', async () => {
  const viewer = await signUp()
  const [notificationId] = await insertNotifications(viewer.userId, [
    {type: 'TEAM_ARCHIVED', teamId: viewer.teamId, archivorUserId: viewer.userId}
  ])

  const timelineEvent = await timelineEventOf(notificationId!, {cookie: viewer.cookie})

  expect(timelineEvent).toBeNull()
})

test("an archived team's meeting still opens", async () => {
  const viewer = await signUp()
  const archivedTeamId = (
    await send(
      ADD_TEAM,
      {newTeam: {name: `Team ${generateUID()}`, orgId: viewer.orgId, isPublic: false}},
      {cookie: viewer.cookie}
    )
  ).addTeam.team.id as string
  const meetingId = await startTeamPrompt({...viewer, teamId: archivedTeamId})
  const [timelineEventId] = await insertTimelineEvents(viewer.userId, meetingId, [
    meetingRow(viewer, archivedTeamId)
  ])
  await send(ARCHIVE_TEAM, {teamId: archivedTeamId}, {cookie: viewer.cookie})

  const timelineEvent = await timelineEventOf(timelineEventId!, {cookie: viewer.cookie})

  expect(timelineEvent).toMatchObject({
    id: timelineEventId,
    team: {isArchived: true},
    meeting: {name: expect.any(String), meetingMembers: [{id: expect.any(String)}]}
  })
})

test("a personal access token can't look one up", async () => {
  const {viewer, timelineEventId} = await setUpOwnMeetingEvent()

  const res = await sendPublic({
    query: TIMELINE_EVENT,
    variables: {id: timelineEventId},
    bearerToken: await createPersonalAccessToken(['USERS_READ', 'MEETINGS_READ'], {
      cookie: viewer.cookie
    })
  })

  expect(res.errors?.[0]).toMatchObject({extensions: {code: 'FORBIDDEN'}})
  expect(JSON.stringify(res.data)).not.toContain(timelineEventId)
})

test("a meeting's summary Page", async () => {
  const {viewer, meetingId, timelineEventId} = await setUpOwnMeetingEvent()
  const summaryPageId = await createPage(viewer.cookie, viewer.teamId)
  await setPageTitle(summaryPageId, 'Standup summary')
  await setSummaryPage(meetingId, summaryPageId)

  const timelineEvent = await timelineEventOf(timelineEventId, {cookie: viewer.cookie})

  expect(timelineEvent?.meeting.summaryPage).toMatchObject({
    id: summaryPageId,
    title: 'Standup summary',
    createdAt: expect.any(String)
  })
})

test('no summary Page is null', async () => {
  const {viewer, timelineEventId} = await setUpOwnMeetingEvent()

  const timelineEvent = await timelineEventOf(timelineEventId, {cookie: viewer.cookie})

  expect(timelineEvent?.meeting.summaryPage).toBeNull()
})

test('a deleted summary Page is null', async () => {
  const {viewer, meetingId, timelineEventId} = await setUpOwnMeetingEvent()
  const summaryPageId = await createPage(viewer.cookie, viewer.teamId)
  await setSummaryPage(meetingId, summaryPageId)
  await getKysely()
    .updateTable('Page')
    .set({deletedAt: new Date()})
    .where('id', '=', CipherId.fromClient(summaryPageId)[0])
    .execute()

  const timelineEvent = await timelineEventOf(timelineEventId, {cookie: viewer.cookie})

  expect(timelineEvent?.meeting.summaryPage).toBeNull()
})

test('a teammate without Page access gets only the title', async () => {
  const {owner, member, meetingId} = await setUpMentionTeam()
  const ownersPrivatePageId = await createPage(owner.cookie)
  await setPageTitle(ownersPrivatePageId, 'Owner’s private summary')
  await setSummaryPage(meetingId, ownersPrivatePageId)
  const [memberEventId] = await insertTimelineEvents(member.userId, meetingId, [meetingRow(owner)])

  const timelineEvent = await timelineEventOf(memberEventId!, {cookie: member.cookie})
  const contentRes = await sendPublic({
    query: SUMMARY_PAGE_CONTENT,
    variables: {id: memberEventId},
    cookie: member.cookie
  })

  expect(timelineEvent?.meeting.summaryPage).toEqual({
    id: ownersPrivatePageId,
    title: 'Owner’s private summary',
    createdAt: null,
    access: {viewer: null}
  })
  expect(contentRes.data.viewer.timelineEvent.meeting.summaryPage).toEqual({
    title: 'Owner’s private summary',
    content: null
  })
  expect(contentRes.errors).toHaveLength(1)
  expect(contentRes.errors[0]).toMatchObject({extensions: {code: 'FORBIDDEN'}})
  expect(contentRes.errors[0].path).toEqual([
    'viewer',
    'timelineEvent',
    'meeting',
    'summaryPage',
    'content'
  ])
})
