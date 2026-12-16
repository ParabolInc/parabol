import ms from 'ms'
import {parseReportSpec} from '../../client/shared/reports/parseReportSpec'
import {REPORT_HIDDEN_VALUE, type ReportSpec} from '../../client/shared/reports/reportCatalog'
import {getNewDataLoader} from '../dataloader/getNewDataLoader'
import getKysely from '../postgres/getKysely'
import {toTeamHealthCategoryKey} from '../reports/measures/teamHealthAnswers'
import {toOrgStructureKey} from '../reports/orgStructure'
import {
  readLatestTeamHealthCheckEndedAt,
  readReportTeamHealthChecks,
  readReportTeamHealthStage
} from '../reports/reportTeamHealth'
import runReport from '../reports/runReport'
import {createPGTables, truncatePGTables} from './common'

const TEST_DB = 'runReportTest'
const TABLES = [
  'Organization',
  'OrganizationUser',
  'OrganizationUserAudit',
  'Team',
  'TeamMember',
  'NewMeeting',
  'MeetingMember',
  'Discussion',
  'Task',
  'Integration',
  'IntegrationAssignment',
  'User',
  'MeetingTemplate',
  'RetroReflectionGroup',
  'AgendaItem',
  'TeamHealthCategory',
  'TeamHealthQuestion',
  'TeamHealthResponse',
  'TeamHealthCategorySummary',
  'OrgStructureLevel',
  'OrgStructureValue',
  'OrgStructurePlacement',
  'TeamPromptResponse',
  'TeamInvitation',
  'Page'
]

const ORG_ID = 'reportOrg'
const STARTER_ORG_ID = 'starterOrg'
const LEADER = 'leader'
const ALEX = 'alex'
const BLAIR = 'blair'
const CASEY = 'casey'
const DREW = 'drew'
const EMERY = 'emery'
const APOLLO = 'apollo'
const BOREALIS = 'borealis'
const CYGNUS = 'cygnus'
const DORADO = 'dorado'

const now = Date.now()
const daysAgo = (days: number) => new Date(now - days * ms('1d'))

const pg = getKysely(TEST_DB)

const addOrg = async (id: string, tier: 'starter' | 'team') => {
  await pg
    .insertInto('Organization')
    .values({id, name: id, tier, createdAt: daysAgo(400)})
    .execute()
}

const addOrgUsers = async (orgId: string, userIds: string[], leaderId: string) => {
  await pg
    .insertInto('OrganizationUser')
    .values(
      userIds.map((userId) => ({
        id: `${orgId}:${userId}`,
        orgId,
        userId,
        role: userId === leaderId ? ('BILLING_LEADER' as const) : null,
        joinedAt: daysAgo(60)
      }))
    )
    .execute()
}

const addTeam = async (orgId: string, id: string, userIds: string[], createdDaysAgo = 300) => {
  await pg
    .insertInto('Team')
    .values({
      id,
      name: id.charAt(0).toUpperCase() + id.slice(1),
      orgId,
      createdAt: daysAgo(createdDaysAgo)
    })
    .execute()
  await pg
    .insertInto('TeamMember')
    .values(
      userIds.map((userId) => ({
        id: `${id}::${userId}`,
        teamId: id,
        userId,
        createdAt: daysAgo(20),
        updatedAt: daysAgo(20)
      }))
    )
    .execute()
}

const addMeeting = async (
  id: string,
  teamId: string,
  meetingType: 'retrospective' | 'action' | 'poker' | 'teamHealth' | 'teamPrompt',
  createdDaysAgo: number,
  attendeeIds: string[],
  templateId: string | null = null
) => {
  const createdAt = daysAgo(createdDaysAgo)
  await pg
    .insertInto('NewMeeting')
    .values({
      id,
      teamId,
      meetingType,
      createdAt,
      endedAt: new Date(createdAt.getTime() + ms('1h')),
      facilitatorStageId: 'stage1',
      templateId,
      name: id,
      meetingCount: 1,
      meetingNumber: 1,
      phases: JSON.stringify([])
    })
    .execute()
  if (attendeeIds.length === 0) return
  await pg
    .insertInto('MeetingMember')
    .values(
      attendeeIds.map((userId) => ({
        id: `${id}::${userId}`,
        meetingId: id,
        meetingType,
        teamId,
        userId
      }))
    )
    .execute()
}

const addDiscussion = async (
  id: string,
  teamId: string,
  meetingId: string,
  createdDaysAgo: number,
  discussionTopicType: 'reflectionGroup' | 'agendaItem' = 'reflectionGroup'
) => {
  await pg
    .insertInto('Discussion')
    .values({
      id,
      teamId,
      meetingId,
      discussionTopicId: id,
      discussionTopicType,
      createdAt: daysAgo(createdDaysAgo)
    })
    .execute()
}

interface TaskInput {
  id: string
  teamId: string
  status: 'active' | 'stuck' | 'done' | 'future'
  createdDaysAgo: number
  meetingId?: string
  doneDaysAgo?: number
  doneMeetingId?: string
  discussionId?: string
  service?: string
  isArchived?: boolean
  userId?: string
}

const addTasks = async (tasks: TaskInput[]) => {
  await pg
    .insertInto('Task')
    .values(
      tasks.map((task) => ({
        id: task.id,
        teamId: task.teamId,
        status: task.status,
        content: JSON.stringify({}),
        plaintextContent: task.id,
        createdBy: LEADER,
        userId: task.userId ?? null,
        createdAt: daysAgo(task.createdDaysAgo),
        updatedAt: daysAgo(task.doneDaysAgo ?? task.createdDaysAgo),
        meetingId: task.meetingId ?? null,
        doneAt: task.doneDaysAgo === undefined ? null : daysAgo(task.doneDaysAgo),
        doneMeetingId: task.doneMeetingId ?? null,
        discussionId: task.discussionId ?? null,
        integration: task.service ? JSON.stringify({service: task.service}) : null,
        integrationHash: task.service ? `${task.service}:${task.id}` : null,
        tags: task.isArchived ? ['archived'] : []
      }))
    )
    .execute()
}

// Apollo: leader, alex & emery, who left 3 days ago. Borealis: alex & blair. Cygnus: casey & drew. Dorado: drew
const seedOrg = async () => {
  await addOrg(ORG_ID, 'team')
  await addOrgUsers(ORG_ID, [LEADER, ALEX, BLAIR, CASEY, DREW, EMERY], LEADER)
  await addTeam(ORG_ID, APOLLO, [LEADER, ALEX, EMERY])
  await pg
    .updateTable('TeamMember')
    .set({isNotRemoved: false, updatedAt: daysAgo(3)})
    .where('id', '=', `${APOLLO}::${EMERY}`)
    .execute()
  await addTeam(ORG_ID, BOREALIS, [ALEX, BLAIR])
  await addTeam(ORG_ID, CYGNUS, [CASEY, DREW])
  await addTeam(ORG_ID, DORADO, [DREW])

  await addMeeting('apolloRetro', APOLLO, 'retrospective', 2, [LEADER, ALEX])
  await addMeeting('apolloCheckIn', APOLLO, 'action', 1, [LEADER])
  await addMeeting('borealisPoker', BOREALIS, 'poker', 3, [ALEX, BLAIR])
  await addMeeting('cygnusRetro', CYGNUS, 'retrospective', 10, [CASEY, DREW])

  await addDiscussion('topicWithTask', APOLLO, 'apolloRetro', 2)
  await addDiscussion('topicWithoutTask', APOLLO, 'apolloRetro', 2)
  await addDiscussion('checkInTopic', APOLLO, 'apolloCheckIn', 1)
  await addDiscussion('pokerStory', BOREALIS, 'borealisPoker', 3)

  await addTasks([
    {
      id: 'retroTask',
      teamId: APOLLO,
      status: 'active',
      createdDaysAgo: 2,
      meetingId: 'apolloRetro',
      discussionId: 'topicWithTask'
    },
    {
      id: 'retroTaskDone',
      teamId: APOLLO,
      status: 'done',
      createdDaysAgo: 2,
      meetingId: 'apolloRetro',
      doneDaysAgo: 1
    },
    {id: 'stuckTask', teamId: APOLLO, status: 'stuck', createdDaysAgo: 5},
    {id: 'doneTask', teamId: APOLLO, status: 'done', createdDaysAgo: 5, doneDaysAgo: 2},
    {
      id: 'pokerImport',
      teamId: BOREALIS,
      status: 'active',
      createdDaysAgo: 3,
      meetingId: 'borealisPoker',
      service: 'jira',
      isArchived: true
    },
    {
      id: 'pushedTask',
      teamId: BOREALIS,
      status: 'active',
      createdDaysAgo: 3,
      meetingId: 'borealisPoker',
      service: 'github'
    },
    // done before doneAt was recorded, so its done date comes from the meeting that archived it
    {
      id: 'oldDoneTask',
      teamId: CYGNUS,
      status: 'done',
      createdDaysAgo: 12,
      meetingId: 'cygnusRetro',
      doneMeetingId: 'cygnusRetro'
    }
  ])
  await pg
    .updateTable('Task')
    .set({updatedAt: daysAgo(10)})
    .where('id', '=', 'oldDoneTask')
    .execute()

  await pg
    .insertInto('Integration')
    .values([
      {
        userId: LEADER,
        providerId: 1,
        service: 'jira',
        isActive: true,
        isDefault: true,
        createdAt: daysAgo(10),
        updatedAt: daysAgo(10)
      },
      {
        userId: ALEX,
        providerId: 2,
        service: 'github',
        isActive: false,
        isDefault: true,
        createdAt: daysAgo(10),
        updatedAt: daysAgo(2)
      }
    ])
    .execute()
  // a chat tool's login is never a default: it counts on the team it was connected from
  const blairSlack = await pg
    .insertInto('Integration')
    .values({
      userId: BLAIR,
      providerId: 3,
      service: 'slack',
      isActive: true,
      isDefault: false,
      createdAt: daysAgo(10),
      updatedAt: daysAgo(10)
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  await pg
    .insertInto('IntegrationAssignment')
    .values({integrationId: blairSlack.id, userId: BLAIR, service: 'slack', teamId: BOREALIS})
    .execute()

  await pg
    .insertInto('OrganizationUserAudit')
    .values([
      ...[LEADER, ALEX, BLAIR, CASEY, DREW, EMERY].map((userId) => ({
        orgId: ORG_ID,
        userId,
        eventDate: daysAgo(60),
        eventType: 'added' as const
      })),
      {orgId: ORG_ID, userId: BLAIR, eventDate: daysAgo(2), eventType: 'inactivated' as const}
    ])
    .execute()
}

// The Starter org's busiest teams are first & second; third has the most members but never met
const seedStarterOrg = async () => {
  await addOrg(STARTER_ORG_ID, 'starter')
  await addOrgUsers(STARTER_ORG_ID, ['starterLeader'], 'starterLeader')
  await addTeam(STARTER_ORG_ID, 'first', ['s1', 's2'], 100)
  await addTeam(STARTER_ORG_ID, 'second', ['s1', 's2', 's3'], 50)
  await addTeam(STARTER_ORG_ID, 'third', ['s1', 's2', 's3', 's4', 's5'], 200)
  await addMeeting('firstRetro', 'first', 'retrospective', 4, ['s1', 's2'])
  await addMeeting('secondRetro', 'second', 'retrospective', 4, ['s1', 's2'])
}

const WORK_ORG_ID = 'workOrg'
const WREN = 'wren'
const WENDY = 'wendy'
const XAVIER = 'xavier'
const YARA = 'yara'
const WEB = 'web'
const YARD = 'yard'

// Wren leads the org from Web alone. Web: wren, wendy & xavier. Yard: xavier & yara, whose own retro
// template and topic Wren mustn't see named. Wendy went inactive 10 days ago
const seedWorkOrg = async () => {
  const people = [
    [WREN, 'Wren', 0],
    [WENDY, 'Wendy', 45],
    [XAVIER, 'Xavier', 2],
    [YARA, 'Yara', 90]
  ] as const
  await pg
    .insertInto('User')
    .values(
      people.map(([id, preferredName, lastSeenDaysAgo]) => ({
        id,
        preferredName,
        email: `${id}@example.com`,
        picture: '',
        lastSeenAt: daysAgo(lastSeenDaysAgo)
      }))
    )
    .execute()
  await addOrg(WORK_ORG_ID, 'team')
  await addOrgUsers(WORK_ORG_ID, [WREN, WENDY, XAVIER, YARA], WREN)
  await pg
    .insertInto('OrganizationUserAudit')
    .values([
      ...[WREN, WENDY, XAVIER, YARA].map((userId) => ({
        orgId: WORK_ORG_ID,
        userId,
        eventDate: daysAgo(60),
        eventType: 'added' as const
      })),
      {orgId: WORK_ORG_ID, userId: WENDY, eventDate: daysAgo(10), eventType: 'inactivated' as const}
    ])
    .execute()
  await addTeam(WORK_ORG_ID, WEB, [WREN, WENDY, XAVIER])
  await addTeam(WORK_ORG_ID, YARD, [XAVIER, YARA])
  await pg
    .insertInto('MeetingTemplate')
    .values([
      {
        id: 'startStopContinue',
        name: 'Start Stop Continue',
        scope: 'PUBLIC',
        orgId: 'aGhostOrg',
        teamId: 'aGhostTeam',
        type: 'retrospective',
        illustrationUrl: '',
        mainCategory: 'retrospective'
      },
      {
        id: 'yardTemplate',
        name: 'Yard retro',
        scope: 'TEAM',
        orgId: WORK_ORG_ID,
        teamId: YARD,
        type: 'retrospective',
        illustrationUrl: '',
        mainCategory: 'retrospective'
      }
    ])
    .execute()
  await addMeeting('webRetro', WEB, 'retrospective', 5, [WREN, WENDY], 'startStopContinue')
  await addMeeting('oldWebRetro', WEB, 'retrospective', 40, [WREN, XAVIER], 'startStopContinue')
  await addMeeting('webCheckIn', WEB, 'action', 4, [WREN, XAVIER])
  await addMeeting('yardRetro', YARD, 'retrospective', 6, [XAVIER, YARA], 'yardTemplate')

  await addDiscussion('techDebt', WEB, 'webRetro', 5)
  await addDiscussion('techDebtAgain', WEB, 'webRetro', 5)
  await addDiscussion('docs', WEB, 'webRetro', 5)
  await addDiscussion('hiring', WEB, 'webCheckIn', 4, 'agendaItem')
  await addDiscussion('yardTopic', YARD, 'yardRetro', 6)
  await pg
    .insertInto('RetroReflectionGroup')
    .values([
      {id: 'techDebt', meetingId: 'webRetro', promptId: 'prompt', title: 'Tech debt'},
      {id: 'techDebtAgain', meetingId: 'webRetro', promptId: 'prompt', title: 'tech debt'},
      {id: 'docs', meetingId: 'webRetro', promptId: 'prompt', smartTitle: 'Docs'},
      {id: 'yardTopic', meetingId: 'yardRetro', promptId: 'prompt', title: 'Reorg'}
    ])
    .execute()
  await pg
    .insertInto('AgendaItem')
    .values({
      id: 'hiring',
      content: 'Hiring plan ',
      sortOrder: 'a',
      teamId: WEB,
      teamMemberId: `${WEB}::${WREN}`
    })
    .execute()

  const webTask = (task: Omit<TaskInput, 'teamId'>): TaskInput => ({teamId: WEB, ...task})
  await addTasks([
    ...['debtTask', 'debtTaskToo'].map((id) =>
      webTask({
        id,
        status: 'active',
        createdDaysAgo: 5,
        meetingId: 'webRetro',
        discussionId: 'techDebt',
        userId: WENDY
      })
    ),
    webTask({
      id: 'debtTaskDone',
      status: 'done',
      createdDaysAgo: 5,
      doneDaysAgo: 4,
      meetingId: 'webRetro',
      discussionId: 'techDebtAgain',
      userId: XAVIER
    }),
    webTask({
      id: 'docsTask',
      status: 'done',
      createdDaysAgo: 5,
      doneDaysAgo: 3,
      meetingId: 'webRetro',
      discussionId: 'docs',
      userId: XAVIER
    }),
    webTask({
      id: 'hiringTask',
      status: 'active',
      createdDaysAgo: 4,
      meetingId: 'webCheckIn',
      discussionId: 'hiring',
      userId: WREN
    }),
    {
      id: 'yardTask',
      teamId: YARD,
      status: 'active',
      createdDaysAgo: 6,
      meetingId: 'yardRetro',
      discussionId: 'yardTopic',
      userId: YARA
    },
    webTask({id: 'slowTask', status: 'done', createdDaysAgo: 30, doneDaysAgo: 2}),
    webTask({id: 'task45Days', status: 'active', createdDaysAgo: 45, userId: WENDY}),
    webTask({id: 'task100Days', status: 'stuck', createdDaysAgo: 100}),
    webTask({id: 'task200Days', status: 'future', createdDaysAgo: 200}),
    webTask({id: 'task300Days', status: 'future', createdDaysAgo: 300})
  ])
}

const HEALTH_ORG_ID = 'healthOrg'
const HARBOR = 'harbor'
const HILL = 'hill'
const HEATH = 'heath'
const HOLLOW = 'hollow'
const HAVEN = 'haven'
const SAFETY = 1
const DEPENDABILITY = 2

const addHealthCheck = async (
  teamId: string,
  meetingId: string,
  endedDaysAgo: number,
  answers: readonly (readonly [string, number, number | null])[],
  templateId: string | null = null
) => {
  await addMeeting(meetingId, teamId, 'teamHealth', endedDaysAgo + 1 / 24, [], templateId)
  const resultStages = [SAFETY, DEPENDABILITY].map((questionId, sortOrder) => ({
    id: `${meetingId}:${questionId}`,
    phaseType: 'TEAM_HEALTH_RESULT',
    questionId,
    sortOrder,
    discussionId: `${meetingId}:${questionId}`
  }))
  await pg
    .updateTable('NewMeeting')
    .set({phases: JSON.stringify([{phaseType: 'TEAM_HEALTH_RESULT', stages: resultStages}])})
    .where('id', '=', meetingId)
    .execute()
  await pg
    .insertInto('TeamHealthResponse')
    .values(
      answers.flatMap(([userId, safety, dependability]) => [
        {meetingId, userId, questionId: SAFETY, score: safety},
        {meetingId, userId, questionId: DEPENDABILITY, score: dependability}
      ])
    )
    .execute()
}

// Harbor checked 100, 50 and 5 days ago. Hill's check had 2 people, so it's hidden. Heath checked once, and
// one person skipped a question, which leaves too few answers to show Dependability. Hollow's only check is 100 and a half days old. Haven ran the org's full check 15 days
// ago and its own pulse, which only asks about safety, 3 days ago
const seedHealthOrg = async () => {
  await addOrg(HEALTH_ORG_ID, 'team')
  await addOrgUsers(HEALTH_ORG_ID, ['healthLeader'], 'healthLeader')
  await addTeam(HEALTH_ORG_ID, HARBOR, ['h1', 'h2', 'h3'])
  await addTeam(HEALTH_ORG_ID, HILL, ['h4', 'h5'])
  await addTeam(HEALTH_ORG_ID, HEATH, ['h6', 'h7', 'h8'])
  await addTeam(HEALTH_ORG_ID, HOLLOW, ['h9', 'h10', 'h11'])
  await addTeam(HEALTH_ORG_ID, HAVEN, ['h12', 'h13', 'h14'])
  await pg
    .insertInto('TeamHealthCategory')
    .values([
      {id: SAFETY, name: 'Psychological Safety', userId: 'aGhostUser', sortOrder: 1},
      {id: DEPENDABILITY, name: 'Dependability', userId: 'aGhostUser', sortOrder: 2}
    ])
    .execute()
  await pg
    .insertInto('TeamHealthQuestion')
    .values([
      {id: SAFETY, categoryId: SAFETY, packId: 1, question: 'Can you take risks?'},
      {id: DEPENDABILITY, categoryId: DEPENDABILITY, packId: 1, question: 'Can you count on them?'}
    ])
    .execute()
  // each answer is [person, safety, dependability]
  const checks = [
    [
      HARBOR,
      'harborOld',
      100,
      [
        ['h1', 5, 5],
        ['h2', 5, 5],
        ['h3', 5, 5]
      ]
    ],
    [
      HARBOR,
      'harborBefore',
      50,
      [
        ['h1', 2, 2],
        ['h2', 3, 3],
        ['h3', 4, 1]
      ]
    ],
    [
      HARBOR,
      'harborLatest',
      5,
      [
        ['h1', 4, 2],
        ['h2', 5, 3],
        ['h3', 3, 4]
      ]
    ],
    [
      HILL,
      'hillCheck',
      10,
      [
        ['h4', 1, 1],
        ['h5', 2, 2]
      ]
    ],
    [
      HEATH,
      'heathCheck',
      20,
      [
        ['h6', 4, 4],
        ['h7', 4, 5],
        ['h8', 5, null]
      ]
    ],
    [
      HOLLOW,
      'hollowCheck',
      100.5,
      [
        ['h9', 3, 3],
        ['h10', 3, 3],
        ['h11', 3, 3]
      ]
    ]
  ] as const
  for (const [teamId, meetingId, endedDaysAgo, answers] of checks) {
    await addHealthCheck(teamId, meetingId, endedDaysAgo, answers)
  }
  await pg
    .insertInto('MeetingTemplate')
    .values(
      [
        ['fullHealth', 'Full check'],
        ['pulseHealth', 'Pulse']
      ].map(([id, name]) => ({
        id: id!,
        name: name!,
        scope: 'ORGANIZATION' as const,
        orgId: HEALTH_ORG_ID,
        teamId: HAVEN,
        type: 'teamHealth' as const,
        illustrationUrl: '',
        mainCategory: 'teamHealth'
      }))
    )
    .execute()
  const haven = ['h12', 'h13', 'h14']
  await addHealthCheck(
    HAVEN,
    'havenFull',
    15,
    haven.map((userId) => [userId, 2, 4] as const),
    'fullHealth'
  )
  await addHealthCheck(
    HAVEN,
    'havenPulse',
    3,
    haven.map((userId) => [userId, 5, null] as const),
    'pulseHealth'
  )
}

const BUSINESS_UNIT = 1
const REGION = 2
const PLATFORM = 1
const CUSTODY = 2
const AMERICAS = 3
const REMOVED_LEVEL = 99
const levelId = (rowId: number) => toOrgStructureKey(rowId, 'OrgStructureLevel')
const valueId = (rowId: number) => toOrgStructureKey(rowId, 'OrgStructureValue')

// Apollo and Borealis are Platform and Cygnus is Custody. Dorado isn't placed yet
const seedStructure = async () => {
  await pg
    .insertInto('OrgStructureLevel')
    .values([
      {id: BUSINESS_UNIT, orgId: ORG_ID, name: 'Business unit', sortOrder: 0},
      {id: REGION, orgId: ORG_ID, name: 'Region', sortOrder: 1}
    ])
    .execute()
  await pg
    .insertInto('OrgStructureValue')
    .values([
      {id: PLATFORM, levelId: BUSINESS_UNIT, name: 'Platform', sortOrder: 0},
      {id: CUSTODY, levelId: BUSINESS_UNIT, name: 'Custody', sortOrder: 1},
      {id: AMERICAS, levelId: REGION, name: 'Americas', sortOrder: 0}
    ])
    .execute()
  await pg
    .insertInto('OrgStructurePlacement')
    .values([
      {teamId: APOLLO, levelId: BUSINESS_UNIT, valueId: PLATFORM},
      {teamId: BOREALIS, levelId: BUSINESS_UNIT, valueId: PLATFORM},
      {teamId: CYGNUS, levelId: BUSINESS_UNIT, valueId: CUSTODY},
      {teamId: APOLLO, levelId: REGION, valueId: AMERICAS}
    ])
    .execute()
}

const baseSpec: ReportSpec = {
  measures: ['MEETINGS'],
  breakdown: [],
  filters: [],
  where: [],
  period: {preset: 'LAST_7_DAYS'},
  showAs: 'NUMBER'
}

const report = async (
  overrides: Partial<ReportSpec>,
  {viewerId = LEADER, orgId = ORG_ID, timeZone = 'UTC'} = {}
) => {
  const dataLoader = getNewDataLoader('runReportTest')
  try {
    // the resolvers parse a spec before running it, so a spec that breaks a rule never gets here
    const {spec, problem} = parseReportSpec({...baseSpec, ...overrides})
    if (!spec) throw new Error(problem)
    return await runReport({
      orgId,
      spec,
      timeZone,
      pagePeriod: null,
      viewerId,
      isSuperUser: false,
      dataLoader
    })
  } finally {
    dataLoader.dispose()
  }
}

const valuesOf = (result: Awaited<ReturnType<typeof report>>) =>
  result.rows.map(({values}) => values[0])

const byLabel = (result: Awaited<ReturnType<typeof report>>) =>
  Object.fromEntries(
    result.rows.map(({keys, values}) => [keys.map(({label}) => label).join(' / '), values[0]])
  )

const overDays: Partial<ReportSpec> = {showAs: 'LINE', breakdown: [{dimension: 'DAY'}]}
const byTeam: Partial<ReportSpec> = {showAs: 'BARS', breakdown: [{dimension: 'TEAM'}]}

beforeAll(async () => {
  await pg.schema.createSchema(TEST_DB).ifNotExists().execute()
  await createPGTables(...TABLES)
  await truncatePGTables(...TABLES)
  await seedOrg()
  await seedStarterOrg()
  await seedWorkOrg()
  await seedHealthOrg()
  await seedStructure()
})

afterAll(async () => {
  await pg.schema.dropSchema(TEST_DB).cascade().execute()
  await pg.destroy()
})

describe('meetings', () => {
  test('a meeting only one person joined is not counted', async () => {
    const result = await report({})
    expect(valuesOf(result)).toEqual([2])
    expect(result.step).toBeNull()
  })

  test('daily steps add up to the total', async () => {
    const result = await report(overDays)
    expect(result.step).toBe('DAY')
    expect(valuesOf(result)).toEqual([0, 0, 0, 1, 1, 0, 0])
    expect(result.rows.some(({keys}) => keys[0]!.isPartial)).toBe(false)
  })

  test('a leader sees every team, even ones with nothing to count', async () => {
    expect(byLabel(await report(byTeam))).toEqual({Apollo: 1, Borealis: 1, Cygnus: 0, Dorado: 0})
  })

  test('a member sees only the teams they are on', async () => {
    expect(byLabel(await report(byTeam, {viewerId: ALEX}))).toEqual({Apollo: 1, Borealis: 1})
    expect(valuesOf(await report({}, {viewerId: BLAIR}))).toEqual([1])
  })

  test('every meeting type gets a row', async () => {
    const result = await report({showAs: 'BARS', breakdown: [{dimension: 'MEETING_TYPE'}]})
    expect(byLabel(result)).toEqual({
      Retrospective: 1,
      'Sprint Poker': 1,
      'Check-in': 0,
      Standup: 0,
      'Team Health': 0
    })
  })

  test('the previous period lines up step by step', async () => {
    const total = await report({compareTo: 'PREVIOUS_PERIOD'})
    expect(total.rows[0]!.previousValues).toEqual([1])
    const daily = await report({...overDays, compareTo: 'PREVIOUS_PERIOD'})
    expect(daily.rows.map(({previousValues}) => previousValues![0])).toEqual([0, 0, 0, 1, 0, 0, 0])
  })

  test('only show, sort and limit shape the rows', async () => {
    const atLeastOne = await report({
      ...byTeam,
      showAs: 'TABLE',
      where: [{measure: 'MEETINGS', operator: 'AT_LEAST', value: 1}]
    })
    expect(Object.keys(byLabel(atLeastOne))).toEqual(['Apollo', 'Borealis'])
    expect(atLeastOne.totalRowCount).toBe(2)
    const byNameDescending = await report({...byTeam, sort: {by: 'NAME', order: 'DESC'}})
    expect(Object.keys(byLabel(byNameDescending))).toEqual([
      'Dorado',
      'Cygnus',
      'Borealis',
      'Apollo'
    ])
    const fewest = await report({...byTeam, sort: {by: 'VALUE', order: 'ASC'}, limit: 2})
    expect(Object.keys(byLabel(fewest))).toEqual(['Cygnus', 'Dorado'])
  })

  test('teams that have not met lately, including teams that never met', async () => {
    const result = await report({
      measures: ['LAST_MEETING'],
      showAs: 'TABLE',
      breakdown: [{dimension: 'TEAM'}],
      period: {preset: 'LAST_30_DAYS'},
      where: [{measure: 'LAST_MEETING', operator: 'OLDER_THAN_DAYS', value: 5}]
    })
    expect(byLabel(result)).toEqual({Cygnus: daysAgo(10).getTime(), Dorado: null})
  })

  test('teams that met need 2 members and a counted meeting', async () => {
    expect(valuesOf(await report({measures: ['TEAMS_THAT_MET']}))).toEqual([2])
    expect(
      valuesOf(await report({measures: ['TEAMS_THAT_MET'], period: {preset: 'LAST_30_DAYS'}}))
    ).toEqual([3])
    expect(
      valuesOf(
        await report({
          measures: ['TEAMS_THAT_MET'],
          filters: [{dimension: 'TEAM', values: [APOLLO, DORADO]}]
        })
      )
    ).toEqual([1])
  })

  test('a team met on the day a meeting ended, even one that started before the period', async () => {
    const cygnusOnly: Partial<ReportSpec> = {
      measures: ['TEAMS_THAT_MET'],
      filters: [{dimension: 'TEAM', values: [CYGNUS]}]
    }
    const setCygnusRetroEnd = (endedAt: Date) =>
      pg.updateTable('NewMeeting').set({endedAt}).where('id', '=', 'cygnusRetro').execute()
    expect(valuesOf(await report(cygnusOnly))).toEqual([0])
    await setCygnusRetroEnd(daysAgo(1))
    try {
      expect(valuesOf(await report(cygnusOnly))).toEqual([1])
      expect(valuesOf(await report({...cygnusOnly, ...overDays}))).toEqual([0, 0, 0, 0, 0, 1, 0])
    } finally {
      await setCygnusRetroEnd(new Date(daysAgo(10).getTime() + ms('1h')))
    }
  })

  test('the latest meeting of a type, or of any type, counts only meetings 2 or more people joined, whatever the period', async () => {
    const dataLoader = getNewDataLoader('runReportTest')
    try {
      const latestOf = async (
        orgId: string,
        viewerId: string,
        meetingType: 'retrospective' | 'action' | null
      ) => {
        const {reportableTeamIds} = await report(
          {period: {preset: 'LAST_7_DAYS'}},
          {orgId, viewerId}
        )
        return dataLoader
          .get('latestMeetingAtByTeamIds')
          .load({teamIds: reportableTeamIds, meetingType})
      }
      expect((await latestOf(ORG_ID, LEADER, 'retrospective'))?.getTime()).toBe(
        daysAgo(2).getTime()
      )
      expect(await latestOf(ORG_ID, LEADER, 'action')).toBeNull()
      expect(await latestOf(HEALTH_ORG_ID, 'healthLeader', 'retrospective')).toBeNull()
      expect((await latestOf(WORK_ORG_ID, WREN, 'retrospective'))?.getTime()).toBe(
        daysAgo(5).getTime()
      )
      expect((await latestOf(WORK_ORG_ID, WREN, null))?.getTime()).toBe(daysAgo(4).getTime())
    } finally {
      dataLoader.dispose()
    }
  })

  test('discussions count in counted meetings', async () => {
    expect(valuesOf(await report({measures: ['DISCUSSIONS']}))).toEqual([3])
    expect(valuesOf(await report({measures: ['DISCUSSIONS_WITH_A_TASK']}))).toEqual([1])
  })
})

describe('tasks', () => {
  test('new tasks leave out Sprint Poker imports', async () => {
    expect(valuesOf(await report({measures: ['NEW_TASKS']}))).toEqual([5])
  })

  test('new tasks by the meeting they came from and their status', async () => {
    const result = await report({
      measures: ['NEW_TASKS'],
      showAs: 'HEATMAP',
      breakdown: [{dimension: 'MEETING_TYPE'}, {dimension: 'TASK_STATUS'}]
    })
    expect(result.rows).toHaveLength(24)
    const nonZero = Object.fromEntries(Object.entries(byLabel(result)).filter(([, value]) => value))
    expect(nonZero).toEqual({
      'Retrospective / Active': 1,
      'Retrospective / Done': 1,
      'Sprint Poker / Active': 1,
      'Outside meetings / Stuck': 1,
      'Outside meetings / Done': 1
    })
  })

  test('the latest task is the newest on any team the viewer can report on, whatever the period', async () => {
    const dataLoader = getNewDataLoader('runReportTest')
    try {
      const latestOf = async (orgId: string, viewerId: string) => {
        const {reportableTeamIds} = await report(
          {period: {preset: 'LAST_7_DAYS'}},
          {orgId, viewerId}
        )
        return dataLoader.get('latestTaskAtByTeamIds').load(reportableTeamIds)
      }
      expect((await latestOf(ORG_ID, LEADER))?.getTime()).toBe(daysAgo(2).getTime())
      expect(await latestOf(HEALTH_ORG_ID, 'healthLeader')).toBeNull()
    } finally {
      dataLoader.dispose()
    }
  })

  test('pushed tasks include Sprint Poker imports', async () => {
    const result = await report({
      measures: ['TASKS_PUSHED'],
      showAs: 'BARS',
      breakdown: [{dimension: 'INTEGRATION'}]
    })
    expect(byLabel(result)).toEqual({'Jira Cloud': 1, GitHub: 1})
  })

  test('done dates recorded before doneAt are estimated, and say so', async () => {
    const recent = await report({measures: ['DONE_TASKS']})
    expect(valuesOf(recent)).toEqual([2])
    expect(recent.notes).toEqual([])
    const month = await report({measures: ['DONE_TASKS'], period: {preset: 'LAST_30_DAYS'}})
    expect(valuesOf(month)).toEqual([3])
    expect(month.notes).toEqual([{kind: 'ESTIMATED_HISTORY', count: 1}])
  })

  test('open tasks are read at the end of each day', async () => {
    expect(valuesOf(await report({...overDays, measures: ['OPEN_TASKS']}))).toEqual([
      0, 2, 2, 3, 4, 3, 3
    ])
  })
})

describe('people', () => {
  test('users by team read each team as it is now', async () => {
    const result = await report({...byTeam, measures: ['USERS']})
    expect(byLabel(result)).toEqual({Apollo: 2, Borealis: 2, Cygnus: 2, Dorado: 1})
  })

  test('a member who left counts until the day they left', async () => {
    const result = await report({
      ...overDays,
      measures: ['USERS'],
      filters: [{dimension: 'TEAM', values: [APOLLO]}]
    })
    expect(valuesOf(result)).toEqual([3, 3, 3, 2, 2, 2, 2])
  })

  test('someone who left and came back counts while they were away, since the row is reused', async () => {
    await pg
      .updateTable('TeamMember')
      .set({isNotRemoved: true, updatedAt: daysAgo(1)})
      .where('id', '=', `${APOLLO}::${EMERY}`)
      .execute()
    try {
      const result = await report({
        ...overDays,
        measures: ['USERS'],
        filters: [{dimension: 'TEAM', values: [APOLLO]}]
      })
      expect(valuesOf(result)).toEqual([3, 3, 3, 3, 3, 3, 3])
    } finally {
      await pg
        .updateTable('TeamMember')
        .set({isNotRemoved: false, updatedAt: daysAgo(3)})
        .where('id', '=', `${APOLLO}::${EMERY}`)
        .execute()
    }
  })

  test('a leader counts the whole organization', async () => {
    expect(valuesOf(await report({measures: ['USERS']}))).toEqual([6])
    expect(valuesOf(await report({...overDays, measures: ['ACTIVE_USERS']}))).toEqual([
      6, 6, 6, 6, 5, 5, 5
    ])
  })

  test('a member counts the active people on their teams', async () => {
    const result = await report({...overDays, measures: ['ACTIVE_USERS']}, {viewerId: ALEX})
    expect(valuesOf(result)).toEqual([4, 4, 4, 3, 2, 2, 2])
  })

  test('user integrations count each person and service once, until disconnected', async () => {
    expect(valuesOf(await report({...overDays, measures: ['USER_INTEGRATIONS']}))).toEqual([
      3, 3, 3, 3, 2, 2, 2
    ])
  })
})

describe('limits', () => {
  test('Starter counts its 2 busiest teams and says how many were left out', async () => {
    const result = await report(byTeam, {viewerId: 'starterLeader', orgId: STARTER_ORG_ID})
    expect(byLabel(result)).toEqual({First: 1, Second: 1})
    expect(result.notes).toEqual([{kind: 'STARTER_LIMIT', count: 1}])
  })

  test('rows past the cap are cut, and the note says how many there were', async () => {
    const result = await report({
      showAs: 'TABLE',
      breakdown: [{dimension: 'DAY'}, {dimension: 'TEAM'}, {dimension: 'MEETING_TYPE'}],
      period: {
        range: {
          startAt: daysAgo(400).toISOString().slice(0, 10),
          endAt: daysAgo(36).toISOString().slice(0, 10)
        }
      }
    })
    expect(result.rows).toHaveLength(5000)
    expect(result.notes).toEqual([{kind: 'ROWS_TRUNCATED', count: 365 * 4 * 5}])
  })

  test('a spec that breaks the rules is refused', async () => {
    await expect(report({breakdown: [{dimension: 'TEAM'}]})).rejects.toThrow(
      'NUMBER takes 0 breakdowns'
    )
    await expect(report({}, {timeZone: 'Mars/Olympus_Mons'})).rejects.toThrow("isn't a time zone")
  })
})

describe('people and work', () => {
  const asWren = {orgId: WORK_ORG_ID, viewerId: WREN}
  const asXavier = {orgId: WORK_ORG_ID, viewerId: XAVIER}
  const recently: Partial<ReportSpec> = {showAs: 'TABLE', period: {preset: 'LAST_30_DAYS'}}

  test('active share is the percentage of members active at the reading', async () => {
    expect(byLabel(await report({measures: ['ACTIVE_SHARE'], ...byTeam}, asWren))).toEqual({
      Web: 66.7,
      Yard: 100
    })
    expect(valuesOf(await report({measures: ['ACTIVE_SHARE']}, asWren))).toEqual([75])
  })

  test('last seen lists the members not seen lately, oldest first, whatever the period', async () => {
    const notSeen: Partial<ReportSpec> = {
      measures: ['LAST_SEEN'],
      showAs: 'TABLE',
      breakdown: [{dimension: 'USER'}],
      where: [{measure: 'LAST_SEEN', operator: 'OLDER_THAN_DAYS', value: 30}],
      sort: {by: 'VALUE', order: 'ASC'}
    }
    const labelsOf = (result: Awaited<ReturnType<typeof report>>) =>
      result.rows.map(({keys}) => keys[0]!.label)
    expect(labelsOf(await report(notSeen, asWren))).toEqual(['Yara', 'Wendy'])
    expect(labelsOf(await report(notSeen, {orgId: WORK_ORG_ID, viewerId: WENDY}))).toEqual([
      'Wendy'
    ])
  })

  test('days to done is the median of the tasks finished in the period', async () => {
    const daysToDone: Partial<ReportSpec> = {measures: ['DAYS_TO_DONE']}
    expect(valuesOf(await report(daysToDone, asWren))).toEqual([2])
    expect(
      byLabel(
        await report({...daysToDone, showAs: 'TABLE', breakdown: [{dimension: 'USER'}]}, asWren)
      )
    ).toEqual({Xavier: 1.5, 'No one': 28})
    expect(byLabel(await report({...daysToDone, ...byTeam}, asWren))).toEqual({Web: 2, Yard: null})
  })

  test('open tasks by age keep the ages in order unless sorted', async () => {
    const byAge: Partial<ReportSpec> = {
      measures: ['OPEN_TASKS'],
      showAs: 'BARS',
      breakdown: [{dimension: 'TASK_AGE'}],
      period: {preset: 'ALL_TIME'}
    }
    const inOrder = await report(byAge, asWren)
    expect(inOrder.rows.map(({keys, values}) => `${keys[0]!.label} ${values[0]}`)).toEqual([
      'Under 30 days 4',
      '30 to 90 days 1',
      '90 to 180 days 1',
      'Over 180 days 2'
    ])
    const byValue = await report({...byAge, sort: {by: 'VALUE', order: 'DESC'}}, asWren)
    expect(byValue.rows.map(({keys}) => keys[0]!.label)).toEqual([
      'Under 30 days',
      'Over 180 days',
      '30 to 90 days',
      '90 to 180 days'
    ])
  })

  test('topics add up whatever their case, and only come from the teams the viewer is on', async () => {
    const byTopic: Partial<ReportSpec> = {
      ...recently,
      measures: ['NEW_TASKS'],
      breakdown: [{dimension: 'TOPIC'}]
    }
    const leader = await report(byTopic, asWren)
    expect(byLabel(leader)).toEqual({'Tech debt': 3, Docs: 1, 'Hiring plan': 1})
    expect(leader.notes).toEqual([{kind: 'TOPICS_FROM_OWN_TEAMS', count: 1}])
    const member = await report(byTopic, asXavier)
    expect(byLabel(member)).toEqual({'Tech debt': 3, Docs: 1, 'Hiring plan': 1, Reorg: 1})
    expect(member.notes).toEqual([])
  })

  test('a team’s own template is named only for the people on that team', async () => {
    const byTemplate: Partial<ReportSpec> = {...recently, breakdown: [{dimension: 'TEMPLATE'}]}
    expect(byLabel(await report(byTemplate, asWren))).toEqual({
      'Start Stop Continue': 1,
      'No template': 1,
      'Another team’s template': 1
    })
    expect(byLabel(await report(byTemplate, asXavier))).toEqual({
      'Start Stop Continue': 1,
      'No template': 1,
      'Yard retro': 1
    })
  })

  test('a team’s copy of a template, named the same, counts as that template', async () => {
    await pg
      .insertInto('MeetingTemplate')
      .values({
        id: 'webStartStopContinue',
        name: ' Start Stop Continue ',
        scope: 'TEAM',
        orgId: WORK_ORG_ID,
        teamId: WEB,
        type: 'retrospective',
        illustrationUrl: '',
        mainCategory: 'retrospective'
      })
      .execute()
    await addMeeting('webRetroCopy', WEB, 'retrospective', 3, [WREN, WENDY], 'webStartStopContinue')
    try {
      const byTemplate: Partial<ReportSpec> = {...recently, breakdown: [{dimension: 'TEMPLATE'}]}
      expect(byLabel(await report(byTemplate, asWren))).toEqual({
        'Start Stop Continue': 2,
        'No template': 1,
        'Another team’s template': 1
      })
      expect(byLabel(await report(byTemplate, asXavier))).toEqual({
        'Start Stop Continue': 2,
        'No template': 1,
        'Yard retro': 1
      })
      await pg
        .updateTable('MeetingTemplate')
        .set({name: 'START STOP CONTINUE'})
        .where('id', '=', 'webStartStopContinue')
        .execute()
      const byLowerLabel = Object.entries(byLabel(await report(byTemplate, asWren))).map(
        ([label, value]) => [label.toLowerCase(), value]
      )
      expect(Object.fromEntries(byLowerLabel)).toEqual({
        'start stop continue': 2,
        'no template': 1,
        'another team’s template': 1
      })
    } finally {
      await pg.deleteFrom('MeetingMember').where('meetingId', '=', 'webRetroCopy').execute()
      await pg.deleteFrom('NewMeeting').where('id', '=', 'webRetroCopy').execute()
      await pg.deleteFrom('MeetingTemplate').where('id', '=', 'webStartStopContinue').execute()
    }
  })

  test('by person, a meeting counts for each person who joined it', async () => {
    expect(byLabel(await report({...recently, breakdown: [{dimension: 'USER'}]}, asWren))).toEqual({
      Wren: 2,
      Wendy: 1,
      Xavier: 2,
      Yara: 1
    })
    expect(
      valuesOf(
        await report(
          {...recently, showAs: 'NUMBER', filters: [{dimension: 'USER', values: [WREN, XAVIER]}]},
          asWren
        )
      )
    ).toEqual([3])
  })

  test('a share or median can’t stack', async () => {
    await expect(
      report(
        {
          measures: ['ACTIVE_SHARE'],
          showAs: 'BARS',
          breakdown: [{dimension: 'TIME'}, {dimension: 'TEAM'}]
        },
        asWren
      )
    ).rejects.toThrow("ACTIVE_SHARE can't be stacked")
  })
})

describe('people, invitations and pages', () => {
  const asWren = {orgId: WORK_ORG_ID, viewerId: WREN}
  const asXavier = {orgId: WORK_ORG_ID, viewerId: XAVIER}
  const recently: Partial<ReportSpec> = {
    showAs: 'BARS',
    period: {preset: 'LAST_30_DAYS'},
    breakdown: [{dimension: 'USER'}]
  }
  const recentlyByTeam: Partial<ReportSpec> = {...recently, breakdown: [{dimension: 'TEAM'}]}

  beforeAll(async () => {
    const facilitators = [
      ['webRetro', WREN],
      ['oldWebRetro', WREN],
      ['webCheckIn', XAVIER],
      ['yardRetro', XAVIER]
    ] as const
    for (const [meetingId, userId] of facilitators) {
      await pg
        .updateTable('NewMeeting')
        .set({facilitatorUserId: userId})
        .where('id', '=', meetingId)
        .execute()
    }
    await pg
      .insertInto('MeetingTemplate')
      .values({
        id: 'dailyStandup',
        name: 'Daily standup',
        scope: 'PUBLIC',
        orgId: 'aGhostOrg',
        teamId: 'aGhostTeam',
        type: 'teamPrompt',
        illustrationUrl: '',
        mainCategory: 'standup'
      })
      .execute()
    await addMeeting('webStandup', WEB, 'teamPrompt', 3, [], 'dailyStandup')
    const standupResponse = (userId: string, promptId: string, isShared: boolean) => ({
      meetingId: 'webStandup',
      userId,
      promptId,
      content: JSON.stringify({}),
      plaintextContent: 'Shipping the export',
      sortOrder: 0,
      sharedAt: isShared ? daysAgo(3) : null
    })
    await pg
      .insertInto('TeamPromptResponse')
      .values([
        standupResponse(WREN, 'yesterday', true),
        standupResponse(WREN, 'today', true),
        standupResponse(WENDY, 'yesterday', false),
        standupResponse(XAVIER, 'yesterday', true)
      ])
      .execute()
    const invitation = (
      id: string,
      teamId: string,
      invitedBy: string,
      email: string,
      createdDaysAgo: number,
      isMassInvite = false
    ) => ({
      id,
      teamId,
      invitedBy,
      email,
      isMassInvite,
      token: id,
      createdAt: daysAgo(createdDaysAgo),
      expiresAt: daysAgo(createdDaysAgo - 30)
    })
    await pg
      .insertInto('TeamInvitation')
      .values([
        invitation('ada', WEB, WREN, 'ada@example.com', 3),
        invitation('adaAgain', WEB, WREN, 'Ada@example.com', 2),
        invitation('ben', WEB, WREN, 'ben@example.com', 2),
        invitation('cy', YARD, XAVIER, 'cy@example.com', 1, true),
        invitation('dee', WEB, WREN, 'dee@example.com', 60)
      ])
      .execute()
    const page = (
      id: number,
      userId: string,
      fields: {teamId?: string; ancestorIds?: number[]; isPrivate?: boolean} & Record<
        string,
        unknown
      >
    ) => ({
      id,
      userId,
      sortOrder: 'a',
      createdAt: daysAgo(3),
      isPrivate: false,
      ancestorIds: [],
      ...fields
    })
    await pg
      .insertInto('Page')
      .values([
        page(9001, WENDY, {teamId: WEB}),
        page(9002, XAVIER, {ancestorIds: [9001], parentPageId: 9001}),
        page(9003, WREN, {isPrivate: true}),
        page(9004, WREN, {teamId: WEB, summaryMeetingId: 'webRetro'}),
        page(9005, WENDY, {teamId: WEB, deletedAt: daysAgo(1)}),
        page(9006, YARA, {teamId: YARD})
      ])
      .execute()
    await pg
      .updateTable('TeamMember')
      .set({isLead: true})
      .where('id', 'in', [`${WEB}::${WREN}`, `${YARD}::${XAVIER}`])
      .execute()
  })

  test('meetings facilitated are split by who facilitated each', async () => {
    expect(
      byLabel(await report({...recently, measures: ['MEETINGS_FACILITATED']}, asWren))
    ).toEqual({Wren: 1, Xavier: 2})
  })

  test('a standup counts once per person who shared an answer, and a draft doesn’t count', async () => {
    expect(byLabel(await report({...recently, measures: ['STANDUP_RESPONSES']}, asWren))).toEqual({
      Wren: 1,
      Xavier: 1
    })
  })

  test('each person invited counts once per team, and a link join counts for whoever made the link', async () => {
    expect(byLabel(await report({...recently, measures: ['INVITATIONS']}, asWren))).toEqual({
      Wren: 2,
      Xavier: 1
    })
    expect(byLabel(await report({...recentlyByTeam, measures: ['INVITATIONS']}, asWren))).toEqual({
      Web: 2,
      Yard: 1
    })
  })

  test('new pages count team pages by their top-level page’s team, not private, deleted or meeting pages', async () => {
    expect(byLabel(await report({...recently, measures: ['NEW_PAGES']}, asWren))).toEqual({
      Wendy: 1,
      Xavier: 1,
      Yara: 1
    })
    expect(byLabel(await report({...recentlyByTeam, measures: ['NEW_PAGES']}, asWren))).toEqual({
      Web: 2,
      Yard: 1
    })
  })

  test('teams led are who leads each team now, which can’t be compared', async () => {
    const teamsLed: Partial<ReportSpec> = {...recently, measures: ['TEAMS_LED']}
    expect(byLabel(await report(teamsLed, asWren))).toEqual({Wren: 1, Xavier: 1})
    await expect(report({...teamsLed, compareTo: 'PREVIOUS_PERIOD'}, asWren)).rejects.toThrow(
      "TEAMS_LED can't be compared"
    )
  })

  test('only someone who sees the whole organization sees what it spends', async () => {
    const spend: Partial<ReportSpec> = {
      measures: ['SPEND'],
      showAs: 'LINE',
      period: {preset: 'LAST_3_MONTHS'},
      breakdown: [{dimension: 'MONTH'}]
    }
    const member = await report(spend, asXavier)
    expect(member.rows).toEqual([])
    expect(member.notes).toEqual([{kind: 'SPEND_FOR_BILLING_LEADERS', count: 1}])
    const leader = await report(spend, asWren)
    expect(leader.notes).toEqual([])
    expect(valuesOf(leader)).toEqual([0, 0, 0])
  })
})

describe('team health', () => {
  const asLeader = {orgId: HEALTH_ORG_ID, viewerId: 'healthLeader'}
  const lastMonth: Partial<ReportSpec> = {
    measures: ['HEALTH_SCORE'],
    period: {preset: 'LAST_30_DAYS'}
  }

  test('each team’s latest check in the period is read, and a check fewer than 3 answered is hidden', async () => {
    const result = await report({...lastMonth, ...byTeam}, asLeader)
    expect(byLabel(result)).toEqual({
      Harbor: 3.5,
      Heath: 4.3,
      Hill: REPORT_HIDDEN_VALUE,
      Hollow: null,
      Haven: 4.5
    })
    expect(result.notes).toEqual([{kind: 'HIDDEN_FOR_ANONYMITY', count: 1}])
  })

  test('a group score averages every answer, so bigger teams weigh more', async () => {
    expect(valuesOf(await report(lastMonth, asLeader))).toEqual([4.1])
  })

  test('a check that asked about less leaves the other categories to the check before it', async () => {
    const result = await report(
      {
        ...lastMonth,
        showAs: 'BARS',
        breakdown: [{dimension: 'CATEGORY'}],
        filters: [{dimension: 'TEAM', values: [HAVEN]}]
      },
      asLeader
    )
    expect(byLabel(result)).toEqual({'Psychological Safety': 5, Dependability: 4})
    const dataLoader = getNewDataLoader('runReportTest')
    try {
      const checks = await readReportTeamHealthChecks(
        await report(
          {
            ...lastMonth,
            showAs: 'HEATMAP',
            breakdown: [{dimension: 'TEAM'}, {dimension: 'CATEGORY'}]
          },
          asLeader
        ),
        dataLoader
      )
      const havenCells = checks
        .filter(({teamId}) => teamId === HAVEN)
        .map(({meetingId, stages}) => [meetingId, stages.map(({questionId}) => questionId)])
      expect(havenCells).toEqual([
        ['havenPulse', [SAFETY]],
        ['havenFull', [DEPENDABILITY]]
      ])
      // a category too few people scored has no stage to mark, and a hidden check has none at all
      const stagesOf = (meetingId: string) =>
        checks
          .find((check) => check.meetingId === meetingId)
          ?.stages.map(({questionId}) => questionId)
      expect(stagesOf('heathCheck')).toEqual([SAFETY])
      expect(stagesOf('hillCheck')).toEqual([])
    } finally {
      dataLoader.dispose()
    }
  })

  test('a side panel opens a shown category’s result stage, and nothing for a hidden one', async () => {
    const dataLoader = getNewDataLoader('runReportTest')
    try {
      const stageOf = (meetingId: string, categoryId: number) =>
        readReportTeamHealthStage(meetingId, toTeamHealthCategoryKey(categoryId), dataLoader)
      expect(await stageOf('harborLatest', SAFETY)).toMatchObject({
        meetingId: 'harborLatest',
        teamId: HARBOR,
        questionId: SAFETY
      })
      expect(await stageOf('hillCheck', SAFETY)).toBeNull()
      expect(await stageOf('heathCheck', DEPENDABILITY)).toBeNull()
    } finally {
      dataLoader.dispose()
    }
  })

  test('history reads the team’s earlier checks, whatever their series', async () => {
    const dataLoader = getNewDataLoader('runReportTest')
    try {
      const history = await dataLoader.get('priorTeamHealthCyclesByMeetingId').load('harborLatest')
      expect(
        history.map(({meetingId, scoreByCategoryId}) => [
          meetingId,
          Object.fromEntries(scoreByCategoryId)
        ])
      ).toEqual([
        ['harborBefore', {[SAFETY]: 3, [DEPENDABILITY]: 2}],
        ['harborOld', {[SAFETY]: 5, [DEPENDABILITY]: 5}]
      ])
    } finally {
      dataLoader.dispose()
    }
  })

  test('the heatmap says when its teams last checked, and that a team that never has hasn’t', async () => {
    const heatmap: Partial<ReportSpec> = {
      ...lastMonth,
      showAs: 'HEATMAP',
      breakdown: [{dimension: 'TEAM'}, {dimension: 'CATEGORY'}]
    }
    const dataLoader = getNewDataLoader('runReportTest')
    try {
      const checked = await report(heatmap, asLeader)
      const checkedAt = await readLatestTeamHealthCheckEndedAt(
        checked.reportableTeamIds,
        dataLoader
      )
      expect(checkedAt?.getTime()).toBeCloseTo(daysAgo(3).getTime(), -5)
      const neverChecked = await report(heatmap)
      expect(
        await readLatestTeamHealthCheckEndedAt(neverChecked.reportableTeamIds, dataLoader)
      ).toBeNull()
      expect(await readReportTeamHealthChecks(neverChecked, dataLoader)).toEqual([])
    } finally {
      dataLoader.dispose()
    }
  })

  test('each template reads its own latest checks, and a template filter reads only its own', async () => {
    const havenOnly = {...lastMonth, filters: [{dimension: 'TEAM' as const, values: [HAVEN]}]}
    expect(
      byLabel(
        await report({...havenOnly, showAs: 'BARS', breakdown: [{dimension: 'TEMPLATE'}]}, asLeader)
      )
    ).toEqual({Pulse: 5, 'Full check': 3})
    expect(
      byLabel(
        await report(
          {
            ...havenOnly,
            showAs: 'BARS',
            breakdown: [{dimension: 'CATEGORY'}],
            filters: [
              ...havenOnly.filters,
              {dimension: 'TEMPLATE', values: ['teamHealth:full check']}
            ]
          },
          asLeader
        )
      )
    ).toEqual({'Psychological Safety': 2, Dependability: 4})
  })

  test('each team is compared with its check from the period before, category by category', async () => {
    const result = await report(
      {
        ...lastMonth,
        showAs: 'HEATMAP',
        breakdown: [{dimension: 'TEAM'}, {dimension: 'CATEGORY'}],
        compareTo: 'PREVIOUS_PERIOD'
      },
      asLeader
    )
    const cells = Object.fromEntries(
      result.rows.map(({keys, values, previousValues}) => [
        keys.map(({label}) => label).join(' / '),
        [values[0], previousValues?.[0]]
      ])
    )
    expect(cells['Harbor / Psychological Safety']).toEqual([4, 3])
    expect(cells['Harbor / Dependability']).toEqual([3, 2])
    expect(cells['Heath / Dependability']).toEqual([REPORT_HIDDEN_VALUE, null])
    // a team's overall score averages every answer, not its categories
    const overall = Object.fromEntries(
      result.rowTotals.map(({keys, values, previousValues}) => [
        keys[0]!.label,
        [values[0], previousValues?.[0]]
      ])
    )
    expect(overall).toMatchObject({Harbor: [3.5, 2.5], Heath: [4.3, null]})
  })

  test('the period before counts only the teams this period has, so Hollow’s old check is left out', async () => {
    const [row] = (await report({...lastMonth, compareTo: 'PREVIOUS_PERIOD'}, asLeader)).rows
    expect([row?.values[0], row?.previousValues?.[0]]).toEqual([4.1, 2.5])
  })

  test('a comparison with nothing in the period before says so', async () => {
    const result = await report(
      {...lastMonth, filters: [{dimension: 'TEAM', values: [HEATH]}], compareTo: 'PREVIOUS_PERIOD'},
      asLeader
    )
    expect(result.notes).toEqual([{kind: 'NOTHING_TO_COMPARE', count: 1}])
  })

  test('over time, each step reads the latest check from the 90 days before it', async () => {
    const harbor: Partial<ReportSpec> = {
      ...lastMonth,
      showAs: 'LINE',
      breakdown: [{dimension: 'DAY'}],
      filters: [{dimension: 'TEAM', values: [HARBOR]}],
      period: {preset: 'LAST_7_DAYS'}
    }
    const days = valuesOf(await report(harbor, asLeader))
    expect(days[0]).toBe(2.5)
    expect(days.at(-1)).toBe(3.5)
    const hollow = valuesOf(
      await report(
        {
          ...harbor,
          filters: [{dimension: 'TEAM', values: [HOLLOW]}],
          period: {
            range: {
              startAt: daysAgo(12).toISOString().slice(0, 10),
              endAt: daysAgo(8).toISOString().slice(0, 10)
            }
          }
        },
        asLeader
      )
    )
    expect(hollow[0]).toBe(3)
    expect(hollow.at(-1)).toBeNull()
  })
})

describe('org structure', () => {
  const byUnit: Partial<ReportSpec> = {
    showAs: 'BARS',
    breakdown: [{dimension: 'TEAM_LEVEL', levelId: levelId(BUSINESS_UNIT)}]
  }

  test('a level adds up its teams, and teams not placed yet are Not set', async () => {
    const result = await report(byUnit)
    expect(byLabel(result)).toEqual({Platform: 2, Custody: 0, 'Not set': 0})
    expect(result.rows.map(({keys}) => keys[0]!.value)).toContain(valueId(PLATFORM))
    expect(result.breakdown).toEqual([{dimension: 'TEAM_LEVEL', levelName: 'Business unit'}])
  })

  test('a person on two teams with the same value counts once', async () => {
    expect(byLabel(await report({...byUnit, measures: ['ACTIVE_USERS']}))).toEqual({
      Platform: 2,
      Custody: 2,
      'Not set': 1
    })
  })

  test('a filter by value counts only the teams placed there', async () => {
    const custody = await report({
      period: {preset: 'LAST_30_DAYS'},
      filters: [
        {dimension: 'TEAM_LEVEL', levelId: levelId(BUSINESS_UNIT), values: [valueId(CUSTODY)]}
      ]
    })
    expect(valuesOf(custody)).toEqual([1])
    expect(custody.teamCount).toBe(1)
  })

  test('a member only sees the values of the teams they’re on', async () => {
    expect(byLabel(await report(byUnit, {viewerId: ALEX}))).toEqual({Platform: 2})
  })

  test('a breakdown on a removed level shows teams instead, and says so', async () => {
    const result = await report({
      showAs: 'BARS',
      breakdown: [{dimension: 'TEAM_LEVEL', levelId: levelId(REMOVED_LEVEL)}]
    })
    expect(byLabel(result)).toEqual({Apollo: 1, Borealis: 1, Cygnus: 0, Dorado: 0})
    expect(result.breakdown).toEqual([{dimension: 'TEAM', levelName: null}])
    expect(result.notes).toEqual([{kind: 'STRUCTURE_LEVEL_REMOVED', count: 1}])
    const withTeams = await report({
      showAs: 'HEATMAP',
      breakdown: [{dimension: 'TEAM_LEVEL', levelId: levelId(REMOVED_LEVEL)}, {dimension: 'TEAM'}]
    })
    expect(byLabel(withTeams)).toMatchObject({'Removed level / Apollo': 1})
    expect(withTeams.breakdown).toEqual([
      {dimension: 'TEAM_LEVEL', levelName: null},
      {dimension: 'TEAM', levelName: null}
    ])
  })

  test('a filter on a removed level stops the report rather than count every team', async () => {
    const result = await report({
      filters: [
        {dimension: 'TEAM_LEVEL', levelId: levelId(REMOVED_LEVEL), values: [valueId(PLATFORM)]}
      ]
    })
    expect(result.rows).toEqual([])
    expect(result.notes).toEqual([{kind: 'FILTER_LEVEL_REMOVED', count: 1}])
  })
})
