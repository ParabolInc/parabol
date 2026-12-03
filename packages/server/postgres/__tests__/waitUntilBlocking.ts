import {setTimeout as sleep} from 'node:timers/promises'
import {sql, type Transaction} from 'kysely'
import getKysely from '../getKysely'
import type {DB} from '../types/pg'

/** Resolves once another connection is waiting on a lock that this transaction holds */
const waitUntilBlocking = async (trx: Transaction<DB>) => {
  const lockHolder = await sql<{pid: number}>`SELECT pg_backend_pid() AS pid`.execute(trx)
  const lockHolderPid = lockHolder.rows[0]!.pid
  for (let attempt = 0; attempt < 80; attempt++) {
    const {rows} = await sql`
      SELECT pid FROM pg_stat_activity
      WHERE ${lockHolderPid}::int = ANY(pg_blocking_pids(pid))`.execute(getKysely())
    if (rows.length > 0) return
    await sleep(25)
  }
  throw new Error('Nothing waited on the transaction')
}

export default waitUntilBlocking
