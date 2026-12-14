import {type ExpressionBuilder, type SqlBool, type StringReference, sql} from 'kysely'

// Whether a row's columns equal one of the keys, e.g. matchesAnyKey(eb, keys, {teamId: 'varchar', userId: 'varchar'})
// A tuple IN list plans one OR branch per key, half a second of planning for a thousand keys across orgs; an unnest
// plans in a millisecond. node-postgres sends arrays untyped, so each one is cast to its column's Postgres type
export const matchesAnyKey = <DB, TB extends keyof DB, Column extends StringReference<DB, TB>>(
  eb: ExpressionBuilder<DB, TB>,
  keys: readonly Record<NoInfer<Column>, unknown>[],
  columnTypes: Record<Column, string>
) => {
  const columns = Object.keys(columnTypes) as Column[]
  const keyArrays = columns.map(
    (column) => sql`${keys.map((key) => key[column])}::${sql.id(columnTypes[column])}[]`
  )
  return sql<SqlBool>`(${sql.join(columns.map((column) => eb.ref(column)))}) in (select * from unnest(${sql.join(keyArrays)}))`
}
