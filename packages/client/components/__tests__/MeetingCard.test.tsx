import '../../tiptap/extensions/__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import dayjs from 'dayjs'
import type {ReactNode} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import MeetingCard from '../MeetingCard'

const NOW = new Date(2026, 11, 17, 12)
const daysFromNow = (days: number) => dayjs(NOW).add(days, 'day').toISOString()

let mockMeeting: object
let mockConnectedUsers: object[]
let mockIsViewerTurn: boolean

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () => ({})
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: () => mockMeeting
}))
jest.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    params,
    ...rest
  }: {
    children: ReactNode
    to: string
    params?: Record<string, string>
    'aria-label'?: string
  }) =>
    jest.requireActual('react').createElement(
      'a',
      {
        href: to.replace(
          /\$(\w*)/g,
          (_match: string, name: string) => params?.[name || '_splat'] ?? ''
        ),
        'aria-label': rest['aria-label']
      },
      children
    )
}))
jest.mock('../../hooks/useBreakpoint', () => ({__esModule: true, default: () => true}))
jest.mock('../../hooks/useMeetingMemberAvatars', () => ({
  __esModule: true,
  default: () => mockConnectedUsers
}))
jest.mock('../../hooks/useMeetingTurnStatus', () => ({
  __esModule: true,
  default: () => ({isViewerTurn: mockIsViewerTurn, responseProgress: null})
}))
jest.mock('../../hooks/useMeetingSeriesDate', () => ({
  useMeetingSeriesDate: () => ({label: 'Dec 17 - Dec 24', tooltip: 'Next on Dec 24'})
}))
jest.mock('../../hooks/useStartSeriesNow', () => ({
  __esModule: true,
  default: () => ({
    isStartSeriesNowOpen: false,
    closeStartSeriesNow: () => {},
    startNextMeeting: () => {},
    onStartSeriesNow: () => {},
    isStartingSeries: false
  })
}))
jest.mock('../MeetingCardOptionsMenuRoot', () => ({__esModule: true, default: () => null}))
jest.mock('../MeetingSeriesManager', () => ({__esModule: true, default: () => null}))
jest.mock('../Recurrence/EndRecurringMeetingModal', () => ({EndRecurringMeetingModal: () => null}))
jest.mock('../StartMeetingSeriesNowDialog', () => ({__esModule: true, default: () => null}))
jest.mock('../EditRecurrenceDialog', () => ({__esModule: true, default: () => null}))
jest.mock('../AvatarList', () => ({__esModule: true, default: () => null}))
jest.mock('../../utils/reportClientError', () => ({__esModule: true, default: () => {}}))

const standup = {
  id: 'standup1',
  name: 'Design daily',
  meetingType: 'teamPrompt',
  locked: false,
  endedAt: null,
  autoEndsAt: null,
  phases: [],
  facilitatorStageId: 'stage1',
  team: {id: 'team1', name: 'Design', orgId: 'org1'},
  meetingMembers: [],
  meetingSeries: null
}
const recurringSeries = {
  id: 'series1',
  title: 'Weekly design daily',
  cancelledAt: null,
  nextMeetingDate: daysFromNow(7),
  groupId: null,
  groupSeries: [],
  owner: null
}

const render = (meeting: object, {showViewerTurn = true, isViewerTurn = false} = {}) => {
  mockMeeting = meeting
  mockIsViewerTurn = isViewerTurn
  return renderToStaticMarkup(
    <TooltipProvider>
      <MeetingCard meeting={{} as never} showViewerTurn={showViewerTurn} />
    </TooltipProvider>
  )
}
// icons are dropped rather than read: a future one carrying a <title> would otherwise
// feed words to the assertions below that say the card names no length of time.
// Side-by-side elements are joined with a space so their words cannot run together
const textOf = (markup: string) => {
  const host = document.createElement('div')
  host.innerHTML = markup
  host.querySelectorAll('svg').forEach((icon) => icon.remove())
  const words: string[] = []
  const collect = (node: ChildNode) => {
    if (node.nodeType === 3) {
      const text = node.textContent?.trim()
      if (text) words.push(text)
      return
    }
    node.childNodes.forEach(collect)
  }
  host.childNodes.forEach(collect)
  return words.join(' ')
}

beforeEach(() => {
  jest.useFakeTimers({now: NOW})
  mockConnectedUsers = []
  mockIsViewerTurn = false
})

afterEach(() => {
  jest.useRealTimers()
})

test('a meeting that will end itself shows its end date and says it has gone idle', () => {
  const text = textOf(render({...standup, autoEndsAt: daysFromNow(30)}))
  expect(text).toContain('Ends Jan 16')
  expect(text).toContain('Gone idle')
})

test('the idle line names no length of time, even for a meeting last touched over a year ago', () => {
  const longIdleStandup = {
    ...standup,
    autoEndsAt: daysFromNow(30),
    lastActivityAt: dayjs(NOW).subtract(430, 'day').toISOString()
  }
  const text = textOf(render(longIdleStandup))
  expect(text).toContain('Gone idle')
  expect(text).not.toMatch(/\d+ ?(days?|weeks?|months?|years?)/i)
})

test('a meeting that is not marked shows neither', () => {
  const text = textOf(render(standup))
  expect(text).not.toMatch(/Ends |[Ii]dle/)
})

test('a completed meeting shows neither, even though its end date was never cleared', () => {
  const autoEndedStandup = {
    ...standup,
    autoEndsAt: dayjs(NOW).subtract(1, 'day').toISOString(),
    endedAt: dayjs(NOW).subtract(1, 'day').toISOString()
  }
  const text = textOf(render(autoEndedStandup))
  expect(text).toContain('Completed')
  expect(text).not.toMatch(/Ends |[Ii]dle/)
})

test('a meeting someone ended before its date shows no future date either', () => {
  const handEndedStandup = {
    ...standup,
    autoEndsAt: daysFromNow(20),
    endedAt: dayjs(NOW).subtract(1, 'hour').toISOString()
  }
  const text = textOf(render(handEndedStandup))
  expect(text).toContain('Completed')
  expect(text).not.toMatch(/Ends |[Ii]dle/)
})

test('on the viewer’s turn the Respond button stays, beside the idle line', () => {
  const markup = render({...standup, autoEndsAt: daysFromNow(30)}, {isViewerTurn: true})
  expect(markup).toContain('aria-label="Respond to Design daily"')
  expect(textOf(markup)).toContain('Gone idle')
})

test('a team health check is answered at its own respond page, with the idle line beside it', () => {
  const markup = render(
    {...standup, meetingType: 'teamHealth', autoEndsAt: daysFromNow(30)},
    {isViewerTurn: true}
  )
  expect(markup).toContain('href="/meet/standup1/respond"')
  expect(textOf(markup)).toContain('Gone idle')
})

test('with no turn to take, the idle line stands alone and there is no Respond', () => {
  const markup = render({...standup, autoEndsAt: daysFromNow(30)})
  expect(textOf(markup)).toContain('Gone idle')
  expect(markup).not.toContain('Respond')
})

test('an unmarked meeting on the viewer’s turn is unchanged: Your turn and Respond', () => {
  const markup = render(standup, {isViewerTurn: true})
  expect(textOf(markup)).toContain('Your turn')
  expect(markup).toContain('aria-label="Respond to Design daily"')
})

test('a recurring meeting that will end itself wears both labels', () => {
  const text = textOf(
    render({...standup, autoEndsAt: daysFromNow(30), meetingSeries: recurringSeries})
  )
  expect(text).toContain('Ends Jan 16')
  expect(text).toContain('Recurring')
})

test('a recurring meeting that is not marked wears only Recurring', () => {
  const text = textOf(render({...standup, meetingSeries: recurringSeries}))
  expect(text).toContain('Recurring')
  expect(text).not.toMatch(/Ends /)
})

test('offers nothing to dismiss or hide the warning', () => {
  const markup = render({...standup, autoEndsAt: daysFromNow(30)}, {isViewerTurn: true})
  expect(markup).not.toMatch(/aria-label="(Dismiss|Hide|Mute|Snooze)/)
})
