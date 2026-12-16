import {
  commitLocalUpdate,
  Environment,
  Network,
  RecordSource,
  type RecordSourceProxy,
  Store
} from 'relay-runtime'
import getNotificationRecordTeamId from '../handlers/getNotificationRecordTeamId'

const createTeam = (store: RecordSourceProxy, teamId: string) => {
  const team = store.create(teamId, 'Team')
  team.setValue(teamId, 'id')
  return team
}

const readTeamIdOf = (buildNotification: (store: RecordSourceProxy) => void) => {
  const environment = new Environment({
    network: Network.create(async () => ({data: {}})),
    store: new Store(new RecordSource())
  })
  let teamId: string | null | undefined
  commitLocalUpdate(environment, (store) => {
    buildNotification(store)
    teamId = getNotificationRecordTeamId(store.get('notification1')!)
  })
  return teamId
}

test('a notification about a team is keyed by that team', () => {
  expect(
    readTeamIdOf((store) => {
      store
        .create('notification1', 'NotifyKickedOut')
        .setLinkedRecord(createTeam(store, 't1'), 'team')
    })
  ).toBe('t1')
})

test('a meeting-bound notification with no team of its own is keyed by its meeting’s team', () => {
  expect(
    readTeamIdOf((store) => {
      const meeting = store.create('meeting1', 'TeamPromptMeeting')
      meeting.setLinkedRecord(createTeam(store, 't2'), 'team')
      store.create('notification1', 'NotifyResponseMentioned').setLinkedRecord(meeting, 'meeting')
    })
  ).toBe('t2')
})

test('its own team wins over its meeting’s team', () => {
  expect(
    readTeamIdOf((store) => {
      const meeting = store.create('meeting1', 'TeamPromptMeeting')
      meeting.setLinkedRecord(createTeam(store, 't2'), 'team')
      const notification = store.create('notification1', 'NotifyTaskInvolves')
      notification.setLinkedRecord(createTeam(store, 't1'), 'team')
      notification.setLinkedRecord(meeting, 'meeting')
    })
  ).toBe('t1')
})

test('a notification about no team, or a meeting with no team, has no team', () => {
  expect(
    readTeamIdOf((store) => {
      store.create('notification1', 'NotifyPromoteToOrgLeader')
    })
  ).toBeNull()
  expect(
    readTeamIdOf((store) => {
      const meeting = store.create('meeting1', 'TeamPromptMeeting')
      store.create('notification1', 'NotifyResponseMentioned').setLinkedRecord(meeting, 'meeting')
    })
  ).toBeNull()
})

test('a team record with no id gives no team', () => {
  expect(
    readTeamIdOf((store) => {
      const team = store.create('client:team', 'Team')
      store.create('notification1', 'NotifyKickedOut').setLinkedRecord(team, 'team')
    })
  ).toBeNull()
})
