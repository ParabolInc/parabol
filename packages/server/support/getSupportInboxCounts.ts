import type {Kysely} from 'kysely'
import getKysely from '../postgres/getKysely'
import type {DB} from '../postgres/types/pg'
import {isWaitingOnStaff} from './supportInboxConditions'

export interface SupportInboxCounts {
  openCount: number
  waitingOnUsCount: number
}

export default async function getSupportInboxCounts(
  db: Kysely<DB> = getKysely()
): Promise<SupportInboxCounts> {
  return db
    .selectFrom('SupportThread')
    .select(({cast, fn}) => [
      cast<number>(fn.countAll(), 'integer').as('openCount'),
      cast<number>(fn.countAll().filterWhere(isWaitingOnStaff), 'integer').as('waitingOnUsCount')
    ])
    .where('status', '=', 'open')
    .executeTakeFirstOrThrow()
}
