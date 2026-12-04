import {readdirSync, readFileSync} from 'node:fs'
import path from 'node:path'
import {addResolversToSchema} from '@graphql-tools/schema'
import {buildSchema, execute, parse} from 'graphql'
import MeetingMemberId from 'parabol-client/shared/gqlIds/MeetingMemberId'
import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import AuthToken from '../../database/types/AuthToken'
import composeResolvers from '../composeResolvers'
import permissions from '../public/permissions'
import IntegrationService from '../public/types/IntegrationService'
import Task from '../public/types/Task'
import Team from '../public/types/Team'
import TeamMember from '../public/types/TeamMember'

jest.mock('../public/rootSchema', () => ({
  __esModule: true,
  githubRequest: jest.fn(),
  gitlabRequest: jest.fn(),
  linearRequest: jest.fn(),
  default: {}
}))

const typeDefsDir = path.join(__dirname, '../public/typeDefs')
const typeDefsSdl = readdirSync(typeDefsDir)
  .filter((fileName) => fileName.endsWith('.graphql') && !fileName.startsWith('_x'))
  .map((fileName) => readFileSync(path.join(typeDefsDir, fileName), 'utf8'))
  .join('\n')
// Skips the _x stubs that only nestGraphQLEndpoints fills in; assumeValidSDL accepts the deletionDate that importTypeDefs strips from @deprecated
const typeDefs = buildSchema(typeDefsSdl, {assumeValidSDL: true})
const schema = addResolversToSchema({
  schema: typeDefs,
  resolvers: composeResolvers(
    {
      IntegrationService,
      MeetingMember: {__resolveType: () => 'ActionMeetingMember'},
      NewMeeting: {__resolveType: () => 'ActionMeeting'},
      Task,
      Team,
      TeamMember
    },
    permissions,
    typeDefs
  )
})

const viewerId = 'viewer'
const teammateId = 'teammate'
const sharedTeam = {id: 'sharedTeam'}
const otherTeam = {id: 'otherTeam'}

const makeTeamMember = (teamId: string, userId: string, isNotRemoved = true) => ({
  id: TeamMemberId.join(teamId, userId),
  teamId,
  userId,
  isNotRemoved
})
const viewerOnSharedTeam = makeTeamMember(sharedTeam.id, viewerId)
const viewerWhoLeftOtherTeam = makeTeamMember(otherTeam.id, viewerId, false)
const teammateOnSharedTeam = makeTeamMember(sharedTeam.id, teammateId)
const teammateOnOtherTeam = makeTeamMember(otherTeam.id, teammateId)

const meeting = {id: 'otherTeamMeeting', teamId: otherTeam.id}
const meetingMember = {id: MeetingMemberId.join(meeting.id, teammateId)}
const agendaItem = {id: 'otherTeamAgendaItem'}
const discussion = {
  id: 'otherTeamDiscussion',
  teamId: otherTeam.id,
  discussionTopicId: agendaItem.id,
  discussionTopicType: 'agendaItem'
}
const otherTeamTask = {
  id: 'otherTeamTask',
  status: 'active',
  userId: teammateId,
  tags: [],
  updatedAt: new Date()
}
const movedTask = {
  id: 'movedTask',
  status: 'active',
  teamId: sharedTeam.id,
  meetingId: meeting.id,
  discussionId: discussion.id
}

const byId = <T extends {id: string}>(rows: T[]) => new Map(rows.map((row) => [row.id, row]))
const rowsByLoader: Record<string, Map<string, unknown>> = {
  agendaItems: byId([agendaItem]),
  discussions: byId([discussion]),
  meetingMembers: byId([meetingMember]),
  newMeetings: byId([meeting]),
  tasksByTeamId: new Map([[otherTeam.id, [otherTeamTask]]]),
  teamMembers: byId([viewerOnSharedTeam, viewerWhoLeftOtherTeam])
}
const dataLoader = {
  get: (loaderName: string) => {
    const rows = rowsByLoader[loaderName]
    if (!rows) throw new Error(`unexpected loader ${loaderName}`)
    const load = async (id: string) => rows.get(id)
    return {load, loadNonNull: load}
  }
}

const session = (tms: string[]) => new AuthToken({sub: viewerId, tms})
const superUser = (tms: string[]) => new AuthToken({sub: viewerId, tms, rol: 'su'})
const limitedToken = (tms: string[]) =>
  new AuthToken({sub: viewerId, tms, aud: 'action-pat', scope: ['tasks:read', 'meetings:read']})

// No rule guards the payload, so the viewer already holds each parent record in it
const readPayloads = (
  selection: string,
  payloads: Record<string, object>,
  authToken: AuthToken | null
) =>
  execute({
    schema,
    document: parse(`subscription { notificationSubscription { ${selection} } }`),
    rootValue: {notificationSubscription: payloads},
    contextValue: {authToken, dataLoader}
  })

const readLinkedRecords = (authToken: AuthToken | null) =>
  readPayloads(
    `
      AddOrgPayload { teamMember { meetingMember(meetingId: "${meeting.id}") { id } } }
      AddTeamPayload { teamMember { tasks { edges { node { id } } } } }
      CreateTaskPayload { task { meeting { id } discussion { id } agendaItem { id } } }
    `,
    {
      AddOrgPayload: {teamMember: teammateOnSharedTeam},
      AddTeamPayload: {teamMember: teammateOnOtherTeam},
      CreateTaskPayload: {task: movedTask}
    },
    authToken
  )

test.each([
  ['someone only on the shared team', session([sharedTeam.id])],
  ['a token limited to the shared team', limitedToken([sharedTeam.id])],
  ['someone signed out', null]
])(
  '%s gets null for the other team’s records, reached through a teammate or a moved task',
  async (_viewer, authToken) => {
    expect(await readLinkedRecords(authToken)).toEqual({
      data: {
        notificationSubscription: {
          AddOrgPayload: {teamMember: {meetingMember: null}},
          AddTeamPayload: {teamMember: {tasks: null}},
          CreateTaskPayload: {task: {meeting: null, discussion: null, agendaItem: null}}
        }
      }
    })
  }
)

test.each([
  ['someone on both teams', session([sharedTeam.id, otherTeam.id])],
  ['a token limited to both teams', limitedToken([sharedTeam.id, otherTeam.id])],
  ['a superuser only on the shared team', superUser([sharedTeam.id])]
])('%s still gets the other team’s records', async (_viewer, authToken) => {
  expect(await readLinkedRecords(authToken)).toEqual({
    data: {
      notificationSubscription: {
        AddOrgPayload: {teamMember: {meetingMember}},
        AddTeamPayload: {teamMember: {tasks: {edges: [{node: {id: otherTeamTask.id}}]}}},
        CreateTaskPayload: {
          task: {meeting: {id: meeting.id}, discussion: {id: discussion.id}, agendaItem}
        }
      }
    }
  })
})

const viewerTeamMemberSelection = 'team { viewerTeamMember { id services { service } } }'

test.each([
  ['someone', session([sharedTeam.id])],
  ['a superuser', superUser([sharedTeam.id])]
])(
  '%s who left a team gets their viewerTeamMember and its services only on the team they are still on',
  async (_viewer, authToken) => {
    const result = await readPayloads(
      `AddOrgPayload { ${viewerTeamMemberSelection} } AddTeamPayload { ${viewerTeamMemberSelection} }`,
      {AddOrgPayload: {team: sharedTeam}, AddTeamPayload: {team: otherTeam}},
      authToken
    )
    expect(result).toEqual({
      data: {
        notificationSubscription: {
          AddOrgPayload: {
            team: {viewerTeamMember: {id: viewerOnSharedTeam.id, services: expect.any(Array)}}
          },
          AddTeamPayload: {team: {viewerTeamMember: null}}
        }
      }
    })
  }
)

test('a superuser on a team their token does not list yet gets a null viewerTeamMember and no errors', async () => {
  const result = await readPayloads(
    `AddTeamPayload { ${viewerTeamMemberSelection} }`,
    {AddTeamPayload: {team: sharedTeam}},
    superUser([])
  )
  expect(result).toEqual({
    data: {notificationSubscription: {AddTeamPayload: {team: {viewerTeamMember: null}}}}
  })
})

test.each([
  'integrations { id }',
  'services { service }',
  'repoIntegrations(first: 1) { hasMore }'
])('someone who left a team is refused %s on their old team member', async (selection) => {
  const result = await readPayloads(
    `AddTeamPayload { teamMember { ${selection} } }`,
    {AddTeamPayload: {teamMember: viewerWhoLeftOtherTeam}},
    session([sharedTeam.id])
  )
  expect(result.data).toEqual({notificationSubscription: {AddTeamPayload: {teamMember: null}}})
  expect(result.errors?.map(({extensions}) => extensions)).toEqual([{code: 'FORBIDDEN'}])
})
