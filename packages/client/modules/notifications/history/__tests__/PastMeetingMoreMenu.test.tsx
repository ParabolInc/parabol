import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  Environment,
  type GraphQLResponse,
  Network,
  RecordSource,
  type RequestParameters,
  Store,
  type Variables
} from 'relay-runtime'
import seedHistoryPage, {seededRetroEvent} from '../../../../mutations/__tests__/seedHistoryPage'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import GraphQLServerError from '../../../../utils/relay/GraphQLServerError'
import PastMeetingMoreMenu from '../PastMeetingMoreMenu'

const mockEmit = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual('../../../../__generated__/useArchiveTimelineEventMutation.graphql').default
}))
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: mockEmit}})
}))

const timelineEventId = seededRetroEvent.id
const teamName = seededRetroEvent.eventTeam.name

const archivedResponse = {
  data: {
    archiveTimelineEvent: {
      timelineEvent: {
        __typename: seededRetroEvent.__typename,
        id: timelineEventId,
        isActive: false
      }
    }
  }
}

const tick = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms))

let root: Root
let host: HTMLElement
let respondToArchive: (response: GraphQLResponse) => void
let refuseArchive: (error: Error) => void
let fetchFn: jest.Mock<Promise<GraphQLResponse>, [RequestParameters, Variables]>

beforeEach(async () => {
  mockEmit.mockClear()
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  fetchFn = jest.fn(
    (_request: RequestParameters, _variables: Variables) =>
      new Promise<GraphQLResponse>((resolve, reject) => {
        respondToArchive = resolve
        refuseArchive = reject
      })
  )
  const environment = new Environment({
    network: Network.create(fetchFn),
    store: new Store(new RecordSource())
  })
  seedHistoryPage(environment)
  await act(async () =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <PastMeetingMoreMenu timelineEventId={timelineEventId} teamName={teamName} />
      </RelayEnvironmentProvider>
    )
  )
})

afterEach(async () => {
  await act(async () => {
    root.unmount()
    await tick()
  })
  document.body.replaceChildren()
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

const moreButton = () => host.querySelector<HTMLButtonElement>('button')!
const menuItems = () => Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'))

const settleTimers = () => act(async () => tick())

const pressKey = async (key: string) => {
  await act(async () => {
    document.activeElement!.dispatchEvent(
      new happyWindow.KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true
      }) as unknown as Event
    )
  })
  await settleTimers()
}

const openMenu = async () => {
  await act(async () => moreButton().focus())
  await pressKey('Enter')
  expect(menuItems()).toHaveLength(1)
}

const chooseArchive = async () => {
  await act(async () => menuItems()[0]!.click())
  await settleTimers()
}

test('the trigger is named More and opens a menu with one item, Archive for the team', async () => {
  expect(moreButton().getAttribute('aria-label')).toBe('More')
  expect(menuItems()).toHaveLength(0)

  await openMenu()

  expect(menuItems()[0]!.textContent).toBe('Archive for C Team')
  expect(fetchFn).not.toHaveBeenCalled()
})

test('the trigger stretches to the height of the buttons beside it instead of staying 36px', () => {
  const triggerClasses = moreButton().className.split(' ')
  expect(triggerClasses).toEqual(expect.arrayContaining(['self-stretch', 'h-auto', 'min-h-9']))
  expect(triggerClasses).not.toContain('h-9')
})

test('choosing Archive commits with the id and keeps focus off More through the answer', async () => {
  await openMenu()

  await chooseArchive()

  expect(fetchFn).toHaveBeenCalledTimes(1)
  expect(fetchFn.mock.calls[0]![1]).toEqual({timelineEventId})
  expect(menuItems()).toHaveLength(0)
  expect(document.activeElement).not.toBe(moreButton())

  await act(async () => respondToArchive(archivedResponse))
  await settleTimers()

  expect(document.activeElement).not.toBe(moreButton())
  expect(mockEmit).not.toHaveBeenCalled()
})

test('closing the menu without choosing Archive still returns focus to More', async () => {
  await openMenu()

  await pressKey('Escape')

  expect(menuItems()).toHaveLength(0)
  expect(document.activeElement).toBe(moreButton())
})

test('choosing Archive again while it is committing does nothing', async () => {
  await openMenu()
  await chooseArchive()

  await openMenu()
  expect(menuItems()[0]!.getAttribute('aria-disabled')).toBe('true')
  await chooseArchive()

  expect(fetchFn).toHaveBeenCalledTimes(1)
})

const refuseArchiveAsForbidden = () =>
  act(async () =>
    refuseArchive(
      new GraphQLServerError([
        {
          name: 'GraphQLError',
          message: 'Not allowed to archive this meeting',
          extensions: {code: 'FORBIDDEN'}
        }
      ])
    )
  )

const isMoreFocused = () => document.activeElement === moreButton()

test('a refused archive shows the snackbar', async () => {
  await openMenu()
  await chooseArchive()

  await refuseArchiveAsForbidden()

  expect(mockEmit).toHaveBeenCalledWith(
    'addSnackbar',
    expect.objectContaining({message: 'Not allowed to archive this meeting'})
  )
})

test('a refused archive puts focus on More', async () => {
  await openMenu()
  await chooseArchive()
  expect(isMoreFocused()).toBe(false)

  await refuseArchiveAsForbidden()
  await settleTimers()

  expect(isMoreFocused()).toBe(true)
})

test('after a refusal, closing the menu without choosing Archive returns focus to More', async () => {
  await openMenu()
  await chooseArchive()
  await refuseArchiveAsForbidden()
  await act(async () => document.body.focus())
  expect(isMoreFocused()).toBe(false)

  await openMenu()
  await pressKey('Escape')

  expect(isMoreFocused()).toBe(true)
})
