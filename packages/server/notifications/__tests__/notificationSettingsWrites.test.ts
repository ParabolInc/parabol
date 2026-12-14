import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import {selectNotificationChannels, selectNotificationPreferences} from '../../postgres/select'
import filterNotificationsByWay from '../filterNotificationsByWay'
import insertAndPublishNotifications from '../insertAndPublishNotifications'
import notificationEventWays, {
  type NotificationEvent,
  notificationEvents
} from '../notificationEventWays'
import replaceNotificationChannels from '../replaceNotificationChannels'
import setNotificationWayForEvents from '../setNotificationWayForEvents'
import setTeamFollowsAllTeams from '../setTeamFollowsAllTeams'
import saveSlackLogin, {saveSlackProvider} from './saveSlackLogin'

const mockPublishNotification = jest.fn()
jest.mock('../../graphql/public/mutations/helpers/publishNotification', () => ({
  __esModule: true,
  default: (...args: unknown[]) => mockPublishNotification(...args)
}))

const pg = getKysely()
const uid = generateUID()
const orgId = `notifWritesOrg|${uid}`
const teamId = `notifWritesTeam1|${uid}`
const otherTeamId = `notifWritesTeam2|${uid}`
const userId = `notifWritesUser|${uid}`
const teammateId = `notifWritesTeammate|${uid}`

const readWays = async (ofTeamId: string | null, event: NotificationEvent, ofUserId = userId) => {
  const dataLoader = getNewDataLoader('notificationSettingsWrites.test')
  const ways = await dataLoader
    .get('notificationWays')
    .load({userId: ofUserId, teamId: ofTeamId, event})
  dataLoader.dispose()
  return [...ways].sort()
}

const readSlackEvents = async (ofTeamId: string | null) => {
  const eventsWithSlack = await Promise.all(
    notificationEvents.map(async (event) =>
      (await readWays(ofTeamId, event)).includes('slack') ? event : null
    )
  )
  return eventsWithSlack.filter((event) => event !== null)
}

const readStoredPreferences = (ofTeamId: string | null) =>
  selectNotificationPreferences()
    .where('userId', '=', userId)
    .where('teamId', ofTeamId ? '=' : 'is', ofTeamId)
    .execute()

const readChannels = () =>
  selectNotificationChannels()
    .where('NotificationChannel.userId', '=', userId)
    .orderBy('NotificationChannel.id')
    .execute()

const slackDefaultEvents = notificationEvents.filter((event) =>
  (notificationEventWays[event].defaultWays as readonly string[]).includes('slack')
)

let slackLoginId: number
const slackChannel = (channelId: string) => ({
  service: 'slack' as const,
  integrationId: slackLoginId,
  channelId,
  channelName: channelId.toLowerCase()
})

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values(
      [userId, teammateId].map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: 'Notification Writer'
      }))
    )
    .execute()
  await pg.insertInto('Organization').values({id: orgId, name: 'Notification Writes'}).execute()
  await pg
    .insertInto('Team')
    .values([teamId, otherTeamId].map((id) => ({id, name: id, orgId})))
    .execute()
  await pg
    .insertInto('TeamMember')
    .values(
      [userId, teammateId].flatMap((memberId) =>
        [teamId, otherTeamId].map((id) => ({
          id: `${memberId}::${id}`,
          userId: memberId,
          teamId: id
        }))
      )
    )
    .execute()
  slackLoginId = await saveSlackLogin(userId, await saveSlackProvider(orgId))
})

afterEach(async () => {
  mockPublishNotification.mockClear()
  await pg.deleteFrom('NotificationPreference').where('userId', '=', userId).execute()
  await pg.deleteFrom('NotificationChannel').where('userId', '=', userId).execute()
  await pg.deleteFrom('Notification').where('userId', 'in', [userId, teammateId]).execute()
  await pg
    .updateTable('TeamMember')
    .set({isNotificationMuted: false})
    .where('userId', '=', userId)
    .execute()
})

afterAll(async () => {
  await pg.deleteFrom('Team').where('orgId', '=', orgId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', 'in', [userId, teammateId]).execute()
  await pg.destroy()
})

describe('setNotificationWayForEvents', () => {
  test('one cell off leaves the way on for every other event', async () => {
    const events = slackDefaultEvents.filter((event) => event !== 'meetingStart')
    await setNotificationWayForEvents({userId, teamId: null, way: 'slack', events})

    expect(await readSlackEvents(null)).toEqual(events)
    expect(await readWays(null, 'meetingStart')).toEqual(
      [...notificationEventWays.meetingStart.defaultWays].filter((way) => way !== 'slack').sort()
    )
  })

  test('a whole column goes off and comes back, and what matches the default is not stored', async () => {
    await setNotificationWayForEvents({userId, teamId: null, way: 'slack', events: []})
    expect(await readSlackEvents(null)).toEqual([])
    expect(await readStoredPreferences(null)).toHaveLength(slackDefaultEvents.length)

    await setNotificationWayForEvents({
      userId,
      teamId: null,
      way: 'slack',
      events: slackDefaultEvents
    })
    expect(await readSlackEvents(null)).toEqual(slackDefaultEvents)
    expect(await readStoredPreferences(null)).toEqual([])
  })

  test('an event the way cannot deliver is left as it was', async () => {
    await setNotificationWayForEvents({userId, teamId: null, way: 'email', events: []})

    expect(await readWays(null, 'meetingStart')).toEqual(
      [...notificationEventWays.meetingStart.defaultWays].sort()
    )
    expect(await readWays(null, 'meetingEnd')).not.toContain('email')
  })

  test('a team’s own choice leaves the choices for all teams alone, and covers every event', async () => {
    await setNotificationWayForEvents({userId, teamId, way: 'slack', events: ['meetingEnd']})

    expect(await readSlackEvents(teamId)).toEqual(['meetingEnd'])
    expect(await readSlackEvents(null)).toEqual(slackDefaultEvents)
    expect(await readSlackEvents(otherTeamId)).toEqual(slackDefaultEvents)
    expect(await readStoredPreferences(teamId)).toHaveLength(notificationEvents.length)
  })

  test('a team with its own choices keeps them when the choices for all teams change', async () => {
    await setNotificationWayForEvents({userId, teamId, way: 'email', events: ['meetingEnd']})
    await setNotificationWayForEvents({userId, teamId: null, way: 'slack', events: []})

    expect(await readSlackEvents(teamId)).toEqual(slackDefaultEvents)
    expect(await readSlackEvents(otherTeamId)).toEqual([])
  })
})

describe('setTeamFollowsAllTeams', () => {
  test('a team’s own choices start as what it sends today', async () => {
    await setNotificationWayForEvents({
      userId,
      teamId: null,
      way: 'slack',
      events: ['meetingStart']
    })
    await setTeamFollowsAllTeams(userId, teamId, false)

    expect(await readStoredPreferences(teamId)).toHaveLength(notificationEvents.length)
    expect(await readSlackEvents(teamId)).toEqual(['meetingStart'])
  })

  test('following all teams again drops the team’s own choices', async () => {
    await setNotificationWayForEvents({userId, teamId, way: 'slack', events: []})
    await setTeamFollowsAllTeams(userId, teamId, true)

    expect(await readStoredPreferences(teamId)).toEqual([])
    expect(await readSlackEvents(teamId)).toEqual(slackDefaultEvents)
  })

  test('choices the team already had are kept when it is given its own', async () => {
    await setNotificationWayForEvents({userId, teamId, way: 'slack', events: []})
    await setTeamFollowsAllTeams(userId, teamId, false)

    expect(await readSlackEvents(teamId)).toEqual([])
  })
})

describe('replaceNotificationChannels', () => {
  test('choosing a channel replaces every channel the team had', async () => {
    await replaceNotificationChannels({userId, place: {teamId}, channel: slackChannel('C0OLD')})
    await replaceNotificationChannels({userId, place: {teamId}, channel: slackChannel('C0NEW')})

    expect(await readChannels()).toMatchObject([
      {teamId, orgId: null, service: 'slack', channelId: 'C0NEW', channelName: 'c0new'}
    ])
  })

  test('a team set to post nowhere keeps a marker, and choosing nothing removes it', async () => {
    await replaceNotificationChannels({userId, place: {teamId}, hasNoChannel: true})
    expect(await readChannels()).toMatchObject([{teamId, service: null, channelId: null}])

    await replaceNotificationChannels({userId, place: {teamId}})
    expect(await readChannels()).toEqual([])
  })

  test('an organization’s default is kept apart from its teams’ own channels', async () => {
    await replaceNotificationChannels({userId, place: {orgId}, channel: slackChannel('C0DEFAULT')})
    await replaceNotificationChannels({userId, place: {teamId}, channel: slackChannel('C0TEAM')})
    await replaceNotificationChannels({userId, place: {orgId}})

    expect(await readChannels()).toMatchObject([{teamId, orgId: null, channelId: 'C0TEAM'}])
  })
})

describe('the in-app choice', () => {
  const taskAssigned = (recipientId: string) => ({
    id: generateUID(),
    type: 'TASK_INVOLVES' as const,
    involvement: 'ASSIGNEE' as const,
    userId: recipientId,
    changeAuthorId: `${teammateId}::${teamId}`,
    teamId
  })
  const taskMentioned = (recipientId: string) => ({
    ...taskAssigned(recipientId),
    involvement: 'MENTIONEE' as const
  })

  test('someone who turned the app off for an event gets no notification, and others still do', async () => {
    await setNotificationWayForEvents({userId, teamId: null, way: 'app', events: ['MENTIONED']})

    const insertedNotifications = await insertAndPublishNotifications([
      taskAssigned(userId),
      taskAssigned(teammateId),
      taskMentioned(userId)
    ])

    expect(insertedNotifications.map(({userId, involvement}) => ({userId, involvement}))).toEqual([
      {userId: teammateId, involvement: 'ASSIGNEE'},
      {userId, involvement: 'MENTIONEE'}
    ])
    expect(mockPublishNotification).toHaveBeenCalledTimes(2)
  })

  test('a muted team sends nothing to the app', async () => {
    await pg
      .updateTable('TeamMember')
      .set({isNotificationMuted: true})
      .where('id', '=', `${userId}::${teamId}`)
      .execute()

    const insertedNotifications = await insertAndPublishNotifications([
      taskAssigned(userId),
      taskAssigned(teammateId)
    ])

    expect(insertedNotifications.map(({userId}) => userId)).toEqual([teammateId])
  })

  test('a notification that is not one of the events always arrives', async () => {
    await setNotificationWayForEvents({userId, teamId: null, way: 'app', events: []})

    const insertedNotifications = await insertAndPublishNotifications([
      {id: generateUID(), type: 'TEAM_ARCHIVED', userId, teamId, archivorUserId: teammateId}
    ])

    expect(insertedNotifications).toHaveLength(1)
  })

  test('a way an event cannot use is never treated as turned off', async () => {
    const dataLoader = getNewDataLoader('notificationSettingsWrites.test')
    const timerRanOut = {type: 'MEETING_STAGE_TIME_LIMIT_END' as const, userId, teamId}
    const emailedNotifications = await filterNotificationsByWay([timerRanOut], 'email', dataLoader)
    dataLoader.dispose()

    expect(emailedNotifications).toEqual([timerRanOut])
  })
})
