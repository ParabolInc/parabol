const getFirstRowAfter = <Row extends {id: string}>(
  rows: readonly Row[],
  lastRowId: string | null
) => {
  if (lastRowId === null) return rows[0]
  const lastRowIndex = rows.findIndex(({id}) => id === lastRowId)
  return lastRowIndex === -1 ? undefined : rows[lastRowIndex + 1]
}

export default getFirstRowAfter
