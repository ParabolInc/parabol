import getPaneQuery from '../getPaneQuery'

test('each pane kind maps to its own query and the variables its Root used to load', () => {
  const panes = (['notification', 'meeting', 'supportThread', 'whatsNew'] as const).map((kind) => {
    const {query, variables} = getPaneQuery({kind, id: 'item1'})
    return {kind, name: query.params.name, variables}
  })
  expect(panes).toEqual([
    {
      kind: 'notification',
      name: 'NotificationDetailPaneQuery',
      variables: {notificationId: 'item1'}
    },
    {kind: 'meeting', name: 'PastMeetingPaneQuery', variables: {timelineEventId: 'item1'}},
    {kind: 'supportThread', name: 'SupportThreadPaneQuery', variables: {threadId: 'item1'}},
    {kind: 'whatsNew', name: 'WhatsNewPaneQuery', variables: {}}
  ])
})
