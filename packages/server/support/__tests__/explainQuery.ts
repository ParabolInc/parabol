import {CompiledQuery, sql} from 'kysely'
import getKysely from '../../postgres/getKysely'

export type PlanNode = {
  'Node Type': string
  'Relation Name'?: string
  'Index Name'?: string
  'Index Cond'?: string
  Plans?: PlanNode[]
}

type ExplainRow = {'QUERY PLAN': {Plan: PlanNode}[]}

export const flattenPlan = (node: PlanNode): PlanNode[] => [
  node,
  ...(node.Plans ?? []).flatMap(flattenPlan)
]

export default async function explainQuery(
  compiled: CompiledQuery,
  {onlyIndexConditions = false}: {onlyIndexConditions?: boolean} = {}
): Promise<PlanNode> {
  return getKysely()
    .transaction()
    .execute(async (trx) => {
      await sql`SET LOCAL enable_seqscan = off`.execute(trx)
      if (onlyIndexConditions) {
        // a tiny test table makes a full index scan cheapest, so leave only bitmap scans, which need an index condition
        await sql`SET LOCAL enable_indexscan = off`.execute(trx)
        await sql`SET LOCAL enable_indexonlyscan = off`.execute(trx)
      }
      const {rows} = await trx.executeQuery<ExplainRow>(
        CompiledQuery.raw(`EXPLAIN (FORMAT JSON) ${compiled.sql}`, [...compiled.parameters])
      )
      const plan = rows[0]?.['QUERY PLAN'][0]?.Plan
      if (!plan) throw new Error('EXPLAIN returned no plan')
      return plan
    })
}
