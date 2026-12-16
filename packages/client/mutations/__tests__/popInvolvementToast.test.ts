import '../../tiptap/extensions/__tests__/installHappyDom'
import type Atmosphere from '../../Atmosphere'
import popInvolvementToast from '../toasts/popInvolvementToast'

test.each([
  ['an untagged task', [], '/team/team1/tasks'],
  ['an archived task', ['archived'], '/team/team1/archive']
])('Check it out! opens the board for %s', (_caseName, tags, expectedPath) => {
  const emit = jest.fn()
  const navigate = jest.fn()
  popInvolvementToast(
    {
      ' $fragmentSpreads': {NotificationTemplate_notification: true},
      id: 'notification1',
      involvement: 'ASSIGNEE',
      status: 'UNREAD',
      changeAuthor: {user: {picture: '', preferredName: 'Sam Kim'}},
      team: {id: 'team1', name: 'C Team'},
      task: {id: 'task1', content: '{}', status: 'active', tags, user: null}
    },
    {atmosphere: {eventEmitter: {emit}} as unknown as Atmosphere, navigate}
  )
  emit.mock.calls[0][1].action.callback()
  expect(navigate).toHaveBeenCalledWith({href: expectedPath})
})
