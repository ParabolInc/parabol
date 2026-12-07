import {renderToStaticMarkup} from 'react-dom/server'
import EmailTaskInvolves from '../EmailTaskInvolves'

let mockNotification: object
let mockLinkUrl: string | undefined

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () => ({})
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: () => mockNotification
}))
jest.mock('../EmailNotificationPicker', () => ({
  __esModule: true,
  default: () => null
}))
jest.mock('../EmailNotificationTemplate', () => ({
  __esModule: true,
  default: ({linkUrl}: {linkUrl: string}) => {
    mockLinkUrl = linkUrl
    return null
  }
}))
jest.mock('../../SummaryEmail/MeetingSummaryEmail/EmailTaskCard', () => ({
  __esModule: true,
  default: () => null
}))

test.each([
  ['an untagged task', [], '/team/team1/tasks'],
  ['an archived task', ['archived'], '/team/team1/archive']
])('See the task in the email links %s to its board', (_caseName, tags, expectedPath) => {
  mockNotification = {
    changeAuthor: {user: {rasterPicture: null, preferredName: 'Sam Kim'}},
    involvement: 'ASSIGNEE',
    team: {id: 'team1', name: 'C Team'},
    task: {tags}
  }
  renderToStaticMarkup(
    <EmailTaskInvolves notificationRef={{} as never} appOrigin='https://action.parabol.co' />
  )
  expect(mockLinkUrl).toBe(
    `https://action.parabol.co${expectedPath}?utm_source=notification+email&utm_medium=email&utm_campaign=notifications&openNotifs=1`
  )
})
