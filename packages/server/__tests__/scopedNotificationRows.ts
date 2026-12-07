import type {Insertable} from 'kysely'
import ms from 'ms'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import type {TimelineEvent} from '../postgres/types/pg'
import {CipherId} from '../utils/CipherId'
import {createPage, signUp} from './common'
import {
  type Auth,
  insertDomainJoinRequest,
  insertNotifications,
  send,
  startTeamPrompt
} from './notificationFixtures'

type ConnectionPage = {
  edges: {node: {id: string} | null}[]
  pageInfo: {hasNextPage: boolean; endCursor: string | null}
}
type ConnectionData = {viewer: Record<string, ConnectionPage>}

export const walk = async (
  query: string,
  fieldName: string,
  auth: Auth,
  variables: Record<string, unknown>,
  pageSize: number
) => {
  const ids: string[] = []
  let after: string | null = null
  for (let pageCount = 0; pageCount < 20; pageCount++) {
    const data: ConnectionData = await send(query, {...variables, first: pageSize, after}, auth)
    const {edges, pageInfo} = data.viewer[fieldName]!
    ids.push(...edges.map(({node}) => node!.id))
    if (!pageInfo.hasNextPage) return ids
    after = pageInfo.endCursor
  }
  throw new Error('walk did not reach the last page in 20 pages')
}

type TimelineEventFixtureRow = Pick<Insertable<TimelineEvent>, 'createdAt'> &
  Partial<Pick<Insertable<TimelineEvent>, 'id' | 'teamId' | 'orgId' | 'type' | 'isActive'>>

export const insertTimelineEvents = async (
  userId: string,
  meetingId: string,
  rows: TimelineEventFixtureRow[]
) => {
  const rowIds = rows.map((row) => row.id ?? generateUID())
  await getKysely()
    .insertInto('TimelineEvent')
    .values(
      rows.map((row, idx) => ({
        type: 'TEAM_PROMPT_COMPLETE',
        ...row,
        id: rowIds[idx]!,
        userId,
        meetingId
      }))
    )
    .execute()
  return rowIds
}

export const ago = (milliseconds: number) => new Date(Date.now() - milliseconds)

export const setUpScopedRows = async () => {
  const viewer = await signUp()
  const other = await signUp()
  const meetingOnViewerTeam = await startTeamPrompt(viewer)
  const pageId = await createPage(viewer.cookie, viewer.teamId)
  const domain = `n3-${generateUID()}.test`.toLowerCase()
  const pg = getKysely()
  await pg
    .updateTable('Organization')
    .set({activeDomain: domain})
    .where('id', '=', viewer.orgId)
    .execute()
  const {id: domainJoinRequestId} = await insertDomainJoinRequest(
    other.userId,
    domain,
    new Date(Date.now() + ms('30d'))
  )
  const [
    meetingRow,
    teamRow,
    oldReadTeamRow,
    otherTeamRow,
    orgRow,
    joinRequestRow,
    pageRow,
    promptRow
  ] = await insertNotifications(viewer.userId, [
    {
      type: 'MEETING_STAGE_TIME_LIMIT_END',
      meetingId: meetingOnViewerTeam,
      status: 'UNREAD',
      createdAt: ago(ms('1m'))
    },
    {
      type: 'TEAM_ARCHIVED',
      teamId: viewer.teamId,
      archivorUserId: viewer.userId,
      status: 'UNREAD',
      createdAt: ago(ms('2m'))
    },
    {
      type: 'TEAM_ARCHIVED',
      teamId: viewer.teamId,
      archivorUserId: viewer.userId,
      status: 'READ',
      createdAt: ago(ms('40d'))
    },
    {
      type: 'KICKED_OUT',
      teamId: other.teamId,
      evictorUserId: other.userId,
      createdAt: ago(ms('3m'))
    },
    {type: 'PROMOTE_TO_BILLING_LEADER', orgId: viewer.orgId, createdAt: ago(ms('4m'))},
    {
      type: 'REQUEST_TO_JOIN_ORG',
      domainJoinRequestId,
      email: other.email,
      name: 'Other',
      picture: 'https://example.com/other.png',
      requestCreatedBy: other.userId,
      createdAt: ago(ms('5m'))
    },
    {
      type: 'PAGE_ACCESS_GRANTED',
      pageId: CipherId.fromClient(pageId)[0],
      ownerId: other.userId,
      role: 'viewer',
      createdAt: ago(ms('6m'))
    },
    {type: 'PROMPT_TO_JOIN_ORG', activeDomain: domain, createdAt: ago(ms('7m'))}
  ])
  await insertNotifications(other.userId, [
    {type: 'TEAM_ARCHIVED', teamId: viewer.teamId, archivorUserId: other.userId},
    {type: 'MEETING_STAGE_TIME_LIMIT_END', meetingId: meetingOnViewerTeam},
    {type: 'PROMOTE_TO_BILLING_LEADER', orgId: viewer.orgId},
    {type: 'PROMPT_TO_JOIN_ORG', activeDomain: domain}
  ])
  return {
    viewer,
    other,
    pageId,
    meetingId: meetingOnViewerTeam,
    rows: {
      meetingRow,
      teamRow,
      oldReadTeamRow,
      otherTeamRow,
      orgRow,
      joinRequestRow,
      pageRow,
      promptRow
    }
  }
}
