import type {Insertable} from 'kysely'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import type {TimelineEvent} from '../postgres/types/pg'
import {type Auth, send} from './notificationFixtures'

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
