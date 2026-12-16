import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, Suspense} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  createOperationDescriptor,
  Environment,
  fetchQuery,
  Network,
  Observable,
  RecordSource,
  Store,
  type Variables
} from 'relay-runtime'
import HistoryRouteQuery, {
  type HistoryRouteQuery as HistoryRouteQueryTypes,
  type NotificationScopeInput
} from '../../../../__generated__/HistoryRouteQuery.graphql'
import type {useHistoryPageSearch_query$key} from '../../../../__generated__/useHistoryPageSearch_query.graphql'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import useHistoryPageSearch from '../useHistoryPageSearch'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (fragmentSource: TemplateStringsArray) => {
    const [, fragmentName] = fragmentSource[0]!.match(/fragment (\w+) on/)!
    return jest.requireActual(`../../../../__generated__/${fragmentName}.graphql`).default
  }
}))

const makePage = (id: string, title: string) => ({
  id,
  title,
  isSyncedBlock: false,
  access: {viewer: 'viewer'},
  team: null
})

const makeSearchResult = (pages: ReturnType<typeof makePage>[]) => ({
  viewer: {id: 'user1', historyPages: pages}
})

const makeRouteResult = (pages: ReturnType<typeof makePage>[]) => ({
  viewer: {
    id: 'user1',
    teams: [],
    history: {edges: [], pageInfo: {endCursor: null, hasNextPage: false}},
    historyPages: pages,
    organizations: [],
    unreadNotificationCount: 0,
    historyTeams: [],
    supportThreads: []
  }
})

const newestPages = [makePage('p1', 'Roadmap'), makePage('p2', 'Payroll')]
const roadTrip = makePage('p9', 'Road trip')

const searchesSent: Variables[] = []
const cancelledSearches: Variables[] = []
let answerSearch: (pages: ReturnType<typeof makePage>[]) => void = () => {}
let failSearch: () => void = () => {}

const createEnvironment = () =>
  new Environment({
    network: Network.create((_params, variables) =>
      Observable.create((sink) => {
        let isFinished = false
        searchesSent.push(variables)
        answerSearch = (pages) => {
          isFinished = true
          sink.next({data: makeSearchResult(pages)})
          sink.complete()
        }
        failSearch = () => {
          isFinished = true
          sink.error(new Error('The socket closed'))
        }
        return () => {
          if (!isFinished) cancelledSearches.push(variables)
        }
      })
    ),
    store: new Store(new RecordSource())
  })

let root: Root
let container: HTMLElement
let searchPages: (query: string) => void
let newestPageNames: string[] = []
let consoleErrors: unknown[][]

const PageOptionsProbe = ({queryRef}: {queryRef: useHistoryPageSearch_query$key}) => {
  const pageSearch = useHistoryPageSearch(queryRef)
  searchPages = pageSearch.searchPages
  newestPageNames = pageSearch.newestPageOptions.map(({name}) => name)
  return <>{pageSearch.pageOptions.map(({name}) => name).join(', ')}</>
}

let environment: Environment

const loadRoute = async (scope: NotificationScopeInput | null) => {
  const variables = {first: 50, after: null, scope, pageSearch: null}
  environment.commitPayload(
    createOperationDescriptor(HistoryRouteQuery, variables),
    makeRouteResult(newestPages)
  )
  const routeData = await fetchQuery<HistoryRouteQueryTypes>(
    environment,
    HistoryRouteQuery,
    variables,
    {fetchPolicy: 'store-or-network'}
  ).toPromise()
  if (!routeData) throw new Error('The route’s query is not in the store')
  return routeData
}

const renderRoute = async (queryRef: useHistoryPageSearch_query$key) => {
  await act(async () =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <Suspense fallback='Searching'>
          <PageOptionsProbe queryRef={queryRef} />
        </Suspense>
      </RelayEnvironmentProvider>
    )
  )
}

const renderPageSearch = async (scope: NotificationScopeInput | null = null) => {
  environment = createEnvironment()
  const routeData = await loadRoute(scope)
  jest.useFakeTimers()
  await renderRoute(routeData)
}

const reloadRoute = async (scope: NotificationScopeInput | null) => {
  jest.useRealTimers()
  const routeData = await loadRoute(scope)
  jest.useFakeTimers()
  await renderRoute(routeData)
}

const typeQuery = async (...keystrokes: string[]) => {
  for (const query of keystrokes) {
    await act(async () => searchPages(query))
  }
}

const waitFor = async (ms: number) => {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms)
  })
}

const answerWith = async (pages: ReturnType<typeof makePage>[]) => {
  await act(async () => {
    answerSearch(pages)
    await jest.advanceTimersByTimeAsync(0)
  })
}

beforeEach(() => {
  searchesSent.length = 0
  cancelledSearches.length = 0
  consoleErrors = []
  jest.spyOn(console, 'error').mockImplementation((...errorArgs: unknown[]) => {
    consoleErrors.push(errorArgs)
  })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  jest.clearAllTimers()
  jest.useRealTimers()
  container.remove()
  jest.restoreAllMocks()
  expect(consoleErrors).toEqual([])
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

test('typing road searches once, 250 ms after the last keystroke, for road', async () => {
  await renderPageSearch()
  await typeQuery('r', 'ro', 'roa', 'road')
  await waitFor(249)
  expect(searchesSent).toEqual([])
  await waitFor(1)
  expect(searchesSent).toEqual([{pageSearch: 'road'}])
})

test('the list keeps the previous Pages while a search is pending, then shows its results', async () => {
  await renderPageSearch()
  await typeQuery('road')
  await waitFor(250)
  expect(searchesSent).toHaveLength(1)
  expect(container.textContent).toBe('Roadmap, Payroll')
  await answerWith([roadTrip])
  expect(container.textContent).toBe('Road trip')
})

test('clearing the search goes back to the newest Pages with no search, from the store', async () => {
  await renderPageSearch()
  await typeQuery('road')
  await waitFor(250)
  await answerWith([roadTrip])
  await typeQuery('')
  await waitFor(250)
  expect(container.textContent).toBe('Roadmap, Payroll')
  expect(searchesSent).toEqual([{pageSearch: 'road'}])
})

test('a search of only spaces is no search', async () => {
  await renderPageSearch()
  await typeQuery(' ', '  ')
  await waitFor(250)
  expect(searchesSent).toEqual([])
  expect(container.textContent).toBe('Roadmap, Payroll')
})

test('the search sends the query trimmed', async () => {
  await renderPageSearch()
  await typeQuery('road', 'road ', 'road m', 'road ma')
  await waitFor(250)
  expect(searchesSent.at(-1)).toEqual({pageSearch: 'road ma'})
  expect(searchesSent.every(({pageSearch}) => pageSearch === pageSearch.trim())).toBe(true)
})

test('a route load that lands after a search was sent searches again, so the results stay the search’s', async () => {
  await renderPageSearch({teamIds: ['t1']})
  await typeQuery('road')
  await waitFor(250)
  expect(searchesSent).toEqual([{pageSearch: 'road'}])
  await reloadRoute(null)
  await waitFor(0)
  expect(searchesSent.at(-1)).toEqual({pageSearch: 'road'})
  await answerWith([roadTrip])
  expect(container.textContent).toBe('Road trip')
})

test('a route load with no search in progress keeps the newest Pages and sends nothing', async () => {
  await renderPageSearch({teamIds: ['t1']})
  await reloadRoute(null)
  await waitFor(250)
  expect(searchesSent).toEqual([])
  expect(container.textContent).toBe('Roadmap, Payroll')
})

test('a search that fails keeps the page and the previous Pages', async () => {
  await renderPageSearch()
  await typeQuery('road')
  await waitFor(250)
  await act(async () => {
    failSearch()
    await jest.advanceTimersByTimeAsync(0)
  })
  expect(container.textContent).toBe('Roadmap, Payroll')
  await typeQuery('roads')
  await waitFor(250)
  await answerWith([roadTrip])
  expect(container.textContent).toBe('Road trip')
})

test('the newest Pages stay the unsearched list while a search shows', async () => {
  await renderPageSearch()
  await typeQuery('road')
  await waitFor(250)
  await answerWith([roadTrip])
  expect(container.textContent).toBe('Road trip')
  expect(newestPageNames).toEqual(['Roadmap', 'Payroll'])
})

test('a newer search cancels the one still in flight, and only that one shows', async () => {
  await renderPageSearch()
  await typeQuery('road')
  await waitFor(250)
  expect(searchesSent).toEqual([{pageSearch: 'road'}])
  expect(cancelledSearches).toEqual([])
  await typeQuery('roads')
  await waitFor(250)
  expect(searchesSent).toEqual([{pageSearch: 'road'}, {pageSearch: 'roads'}])
  expect(cancelledSearches).toEqual([{pageSearch: 'road'}])
  await answerWith([roadTrip])
  expect(container.textContent).toBe('Road trip')
})

test('a search that already landed is not cancelled by the next one', async () => {
  await renderPageSearch()
  await typeQuery('road')
  await waitFor(250)
  await answerWith([roadTrip])
  await typeQuery('roads')
  await waitFor(250)
  expect(searchesSent).toEqual([{pageSearch: 'road'}, {pageSearch: 'roads'}])
  expect(cancelledSearches).toEqual([])
})

test('leaving the page cancels the search still in flight', async () => {
  await renderPageSearch()
  await typeQuery('road')
  await waitFor(250)
  expect(cancelledSearches).toEqual([])
  await act(async () => root.unmount())
  expect(cancelledSearches).toEqual([{pageSearch: 'road'}])
})
