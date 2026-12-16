import {ConnectionHandler, type RecordProxy} from 'relay-runtime'

const getHistoryConns = (viewer: RecordProxy, teamId: string | null) => {
  const allConnection = ConnectionHandler.getConnection(viewer, 'HistoryList_history')
  const teamConnection = teamId
    ? ConnectionHandler.getConnection(viewer, 'HistoryList_history', {scope: {teamIds: [teamId]}})
    : null
  return [allConnection, teamConnection].filter((connection): connection is RecordProxy =>
    Boolean(connection)
  )
}

export default getHistoryConns
