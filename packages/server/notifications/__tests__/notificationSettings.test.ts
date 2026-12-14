import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import {selectNotificationPreferences} from '../../postgres/select'
import notificationEventWays from '../notificationEventWays'
import setNotificationWay from '../setNotificationWay'
import upsertTeamNotificationChannel from '../upsertTeamNotificationChannel'
import saveSlackLogin, {saveSlackProvider} from './saveSlackLogin'

const pg = getKysely()
const uid = generateUID()
const orgId = `notifSettingsOrg|${uid}`
const teamId = `notifSettingsTeam1|${uid}`
const otherTeamId = `notifSettingsTeam2|${uid}`
const userId = `notifSettingsUser|${uid}`
const outsiderId = `notifSettingsOutsider|${uid}`
let slackLoginId: number
let outsiderSlackLoginId: number

const readWays = async (ofTeamId: string | null, event: 'meetingStart' | 'meetingEnd') => {
  const dataLoader = getNewDataLoader('notificationSettings.test')
  const ways = await dataLoader.get('notificationWays').load({userId, teamId: ofTeamId, event})
  dataLoader.dispose()
  return [...ways].sort()
}

const readTeamChannels = async (ofTeamId: string) => {
  const dataLoader = getNewDataLoader('notificationSettings.test')
  const teamChannels = await dataLoader.get('notificationChannelsByTeamId').load(ofTeamId)
  dataLoader.dispose()
  return teamChannels
}

const readStoredPreferences = () =>
  selectNotificationPreferences().where('userId', '=', userId).orderBy('id').execute()

const defaultMeetingStartWays = [...notificationEventWays.meetingStart.defaultWays].sort()
const defaultMeetingEndWays = [...notificationEventWays.meetingEnd.defaultWays].sort()

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values(
      [userId, outsiderId].map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: 'Notification Tester'
      }))
    )
    .execute()
  await pg.insertInto('Organization').values({id: orgId, name: 'Notification Settings'}).execute()
  await pg
    .insertInto('Team')
    .values([teamId, otherTeamId].map((id) => ({id, name: id, orgId})))
    .execute()
  await pg
    .insertInto('TeamMember')
    .values([teamId, otherTeamId].map((id) => ({id: `${userId}::${id}`, userId, teamId: id})))
    .execute()
  const slackProviderId = await saveSlackProvider(orgId)
  slackLoginId = await saveSlackLogin(userId, slackProviderId)
  outsiderSlackLoginId = await saveSlackLogin(outsiderId, slackProviderId)
})

afterEach(async () => {
  await pg.deleteFrom('NotificationPreference').where('userId', '=', userId).execute()
  await pg.deleteFrom('NotificationChannel').where('userId', 'in', [userId, outsiderId]).execute()
  await pg
    .updateTable('TeamMember')
    .set({isNotificationMuted: false})
    .where('userId', '=', userId)
    .execute()
})

afterAll(async () => {
  await pg.deleteFrom('Team').where('orgId', '=', orgId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', 'in', [userId, outsiderId]).execute()
  await pg.destroy()
})

test('without a choice, an event goes out its default ways', async () => {
  expect(await readWays(teamId, 'meetingStart')).toEqual(defaultMeetingStartWays)
  expect(await readWays(null, 'meetingEnd')).toEqual(defaultMeetingEndWays)
})

test('a choice for all teams reaches every team, and a team’s own choice replaces it there', async () => {
  await setNotificationWay({userId, teamId: null, event: 'meetingStart', way: 'slack', isOn: false})
  await setNotificationWay({userId, teamId, event: 'meetingStart', way: 'email', isOn: true})

  const allTeamsWays = defaultMeetingStartWays.filter((way) => way !== 'slack')
  expect(await readWays(otherTeamId, 'meetingStart')).toEqual(allTeamsWays)
  expect(await readWays(teamId, 'meetingStart')).toEqual([...allTeamsWays, 'email'].sort())
})

test('a choice that matches what it would inherit is not stored', async () => {
  await setNotificationWay({userId, teamId: null, event: 'meetingStart', way: 'slack', isOn: false})
  await setNotificationWay({userId, teamId, event: 'meetingStart', way: 'slack', isOn: true})
  expect(await readStoredPreferences()).toHaveLength(2)

  await setNotificationWay({userId, teamId, event: 'meetingStart', way: 'slack', isOn: false})
  expect((await readStoredPreferences()).map((preference) => preference.teamId)).toEqual([null])

  await setNotificationWay({userId, teamId: null, event: 'meetingStart', way: 'slack', isOn: true})
  expect(await readStoredPreferences()).toEqual([])
})

test('a muted team sends nothing, while the user’s other teams are untouched', async () => {
  await pg
    .updateTable('TeamMember')
    .set({isNotificationMuted: true})
    .where('userId', '=', userId)
    .where('teamId', '=', teamId)
    .execute()

  expect(await readWays(teamId, 'meetingStart')).toEqual([])
  expect(await readWays(otherTeamId, 'meetingStart')).toEqual(defaultMeetingStartWays)
})

test('a team without its own channel uses its member’s default for the organization', async () => {
  await pg
    .insertInto('NotificationChannel')
    .values([
      {userId, orgId, service: 'slack', integrationId: slackLoginId, channelId: 'C-default'},
      {
        userId: outsiderId,
        orgId,
        service: 'slack',
        integrationId: outsiderSlackLoginId,
        channelId: 'C-outsider'
      }
    ])
    .execute()
  await upsertTeamNotificationChannel({
    userId,
    teamId,
    service: 'slack',
    integrationId: slackLoginId,
    channelId: 'C-own'
  })

  expect(await readTeamChannels(teamId)).toEqual([
    expect.objectContaining({userId, channelId: 'C-own', isDefault: false})
  ])
  expect(await readTeamChannels(otherTeamId)).toEqual([
    expect.objectContaining({userId, channelId: 'C-default', isDefault: true})
  ])
})

test('a team set to no channel does not fall back to the default', async () => {
  await pg
    .insertInto('NotificationChannel')
    .values([
      {userId, orgId, service: 'slack', integrationId: slackLoginId, channelId: 'C-default'},
      {userId, teamId, service: null}
    ])
    .execute()

  expect(await readTeamChannels(teamId)).toEqual([])
})

test('setting a team’s channel again keeps where the member’s own alerts go unless told', async () => {
  const slackChannel = {userId, teamId, service: 'slack', integrationId: slackLoginId} as const
  await upsertTeamNotificationChannel({
    ...slackChannel,
    channelId: 'C1',
    directChannelId: 'C-alerts'
  })

  await upsertTeamNotificationChannel({...slackChannel, channelId: 'C2'})
  expect(await readTeamChannels(teamId)).toEqual([
    expect.objectContaining({channelId: 'C2', directChannelId: 'C-alerts'})
  ])

  await upsertTeamNotificationChannel({...slackChannel, channelId: 'C2', directChannelId: null})
  expect(await readTeamChannels(teamId)).toEqual([
    expect.objectContaining({channelId: 'C2', directChannelId: null})
  ])
})
