import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import getKysely from '../postgres/getKysely'
import {sendPublic, signUp} from './common'

afterAll(async () => {
  await getKysely().destroy()
})

const START = `
  mutation ArchiveTimelineEventStartTeamHealth($teamIds: [ID!]!, $templateId: ID!) {
    startTeamHealth(teamIds: $teamIds, templateId: $templateId) {
      meetings {
        id
      }
    }
  }
`

const END = `
  mutation ArchiveTimelineEventEndTeamHealth($meetingId: ID!) {
    endTeamHealth(meetingId: $meetingId) {
      meetingId
    }
  }
`

const ARCHIVE = `
  mutation ArchiveTimelineEventArchive($timelineEventId: ID!) {
    archiveTimelineEvent(timelineEventId: $timelineEventId) {
      timelineEvent {
        id
        isActive
      }
    }
  }
`

const TIMELINE = `
  query ArchiveTimelineEventTimeline($eventTypes: [TimelineEventEnum!], $archived: Boolean) {
    viewer {
      timeline(first: 10, eventTypes: $eventTypes, archived: $archived) {
        edges {
          node {
            id
            isActive
          }
        }
      }
    }
  }
`

const readTimeline = async (
  cookie: string,
  eventType: 'TEAM_HEALTH_COMPLETE' | 'createdTeam',
  archived: boolean
): Promise<{id: string; isActive: boolean}[]> => {
  const res = await sendPublic({
    query: TIMELINE,
    variables: {eventTypes: [eventType], archived},
    cookie
  })
  expect(res.errors).toBeUndefined()
  return res.data.viewer.timeline.edges.map(
    ({node}: {node: {id: string; isActive: boolean}}) => node
  )
}

const addTeammate = async (teamId: string) => {
  const teammate = await signUp()
  await getKysely()
    .insertInto('TeamMember')
    .values({
      id: TeamMemberId.join(teamId, teammate.userId),
      teamId,
      userId: teammate.userId,
      isLead: false
    })
    .execute()
  return teammate
}

test('archiving a Team Health check archives it for every team member', async () => {
  const owner = await signUp()
  const teammate = await addTeammate(owner.teamId)
  const start = await sendPublic({
    query: START,
    variables: {teamIds: [owner.teamId], templateId: 'googleProjectAristotleTemplate'},
    cookie: owner.cookie
  })
  const meetingId = start.data.startTeamHealth.meetings[0].id
  const end = await sendPublic({query: END, variables: {meetingId}, cookie: owner.cookie})
  expect(end.errors).toBeUndefined()

  const ownerEvents = await readTimeline(owner.cookie, 'TEAM_HEALTH_COMPLETE', false)
  const teammateEvents = await readTimeline(teammate.cookie, 'TEAM_HEALTH_COMPLETE', false)
  expect(ownerEvents).toEqual([{id: expect.any(String), isActive: true}])
  expect(teammateEvents).toEqual([{id: expect.any(String), isActive: true}])
  const [ownerEvent] = ownerEvents
  const [teammateEvent] = teammateEvents

  const archived = await sendPublic({
    query: ARCHIVE,
    variables: {timelineEventId: ownerEvent!.id},
    cookie: owner.cookie
  })
  expect(archived.errors).toBeUndefined()
  expect(archived.data.archiveTimelineEvent.timelineEvent).toEqual({
    id: ownerEvent!.id,
    isActive: false
  })

  expect(await readTimeline(owner.cookie, 'TEAM_HEALTH_COMPLETE', false)).toEqual([])
  expect(await readTimeline(teammate.cookie, 'TEAM_HEALTH_COMPLETE', false)).toEqual([])
  expect(await readTimeline(owner.cookie, 'TEAM_HEALTH_COMPLETE', true)).toEqual([
    {id: ownerEvent!.id, isActive: false}
  ])
  expect(await readTimeline(teammate.cookie, 'TEAM_HEALTH_COMPLETE', true)).toEqual([
    {id: teammateEvent!.id, isActive: false}
  ])
})

test('archiving an event that is not a meeting fails and leaves it in the timeline', async () => {
  const owner = await signUp()
  const createdTeamEvents = await readTimeline(owner.cookie, 'createdTeam', false)
  expect(createdTeamEvents).toEqual([{id: expect.any(String), isActive: true}])
  const [createdTeamEvent] = createdTeamEvents

  const res = await sendPublic({
    query: ARCHIVE,
    variables: {timelineEventId: createdTeamEvent!.id},
    cookie: owner.cookie
  })
  expect(res.data).toBeNull()
  expect(res.errors).toEqual([
    expect.objectContaining({
      message: 'Only meeting events can be archived',
      extensions: expect.objectContaining({code: 'BAD_USER_INPUT'})
    })
  ])
  expect(await readTimeline(owner.cookie, 'createdTeam', false)).toEqual([
    {id: createdTeamEvent!.id, isActive: true}
  ])
})
