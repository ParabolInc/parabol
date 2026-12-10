import {type RawBuilder, type SqlBool, sql} from 'kysely'
import {z} from 'zod'

const MAX_ID_LENGTH = 100

const keysetCursorSchema = z.object({
  createdAt: z.iso.datetime({precision: 6}).refine((createdAt) => !createdAt.startsWith('0000-')),
  id: z
    .string()
    .min(1)
    .max(MAX_ID_LENGTH)
    .refine((id) => !id.includes('\u0000'))
})

export type KeysetCursor = {createdAt: string; id: string}
export type KeysetRow = {cursorCreatedAt: string; id: string}

type KeysetColumn = RawBuilder<unknown>

export const keysetCreatedAt = (createdAt: KeysetColumn) =>
  sql<string>`to_char(${createdAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`

export const toKeysetCreatedAt = (date: Date) => date.toISOString().replace(/Z$/, '000Z')

export const keysetId = (id: KeysetColumn) => sql<string>`${id} COLLATE "C"`

export const isBeforeKeyset = (createdAt: KeysetColumn, id: KeysetColumn, cursor: KeysetCursor) =>
  sql<SqlBool>`(${createdAt}, ${keysetId(id)}) < (${cursor.createdAt}::timestamptz, ${cursor.id})`

export const encodeKeysetCursor = (createdAt: string, id: string) =>
  btoa(JSON.stringify({createdAt, id}))

export const decodeKeysetCursor = (cursor: string): KeysetCursor | null => {
  try {
    const parsedCursor = keysetCursorSchema.safeParse(JSON.parse(atob(cursor)))
    return parsedCursor.success ? parsedCursor.data : null
  } catch {
    return null
  }
}

const compareNewestFirst = (row: KeysetRow, otherRow: KeysetRow) => {
  if (row.cursorCreatedAt !== otherRow.cursorCreatedAt) {
    return row.cursorCreatedAt < otherRow.cursorCreatedAt ? 1 : -1
  }
  if (row.id !== otherRow.id) return row.id < otherRow.id ? 1 : -1
  return 0
}

export const isRowBeforeKeyset = (row: KeysetRow, cursor: KeysetCursor) =>
  compareNewestFirst(row, {cursorCreatedAt: cursor.createdAt, id: cursor.id}) > 0

export const takeNewestFirst = <Row extends KeysetRow>(rowLists: Row[][], first: number) => {
  const rowsNewestFirst = rowLists.flat().sort(compareNewestFirst)
  return {rows: rowsNewestFirst.slice(0, first), hasNextPage: rowsNewestFirst.length > first}
}
