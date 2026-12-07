import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, Suspense} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  createOperationDescriptor,
  Environment,
  fetchQuery,
  Network,
  RecordSource,
  Store,
  type Variables
} from 'relay-runtime'
import HistoryPageSearchQuery, {
  type HistoryPageSearchQuery as HistoryPageSearchQueryTypes
} from '../../../../__generated__/HistoryPageSearchQuery.graphql'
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

const newestPages = [makePage('p1', 'Roadmap'), makePage('p2', 'Payroll')]
const roadTrip = makePage('p9', 'Road trip')

const searchesSent: Variables[] = []
let answerSearch: (pages: ReturnType<typeof makePage>[]) => void = () => {}

const createEnvironment = () =>
  new Environment({
    network: Network.create(
      (_params, variables) =>
        new Promise((resolve) => {
          searchesSent.push(variables)
          answerSearch = (pages) => resolve({data: makeSearchResult(pages)})
        })
    ),
    store: new Store(new RecordSource())
  })

let root: Root
let container: HTMLElement
let searchPages: (query: string) => void
let consoleErrors: unknown[][]

const PageOptionsProbe = ({queryRef}: {queryRef: useHistoryPageSearch_query$key}) => {
  const pageSearch = useHistoryPageSearch(queryRef)
  searchPages = pageSearch.searchPages
  return <>{pageSearch.pageOptions.map(({name}) => name).join(', ')}</>
}

const renderPageSearch = async () => {
  const environment = createEnvironment()
  environment.commitPayload(
    createOperationDescriptor(HistoryPageSearchQuery, {pageSearch: null}),
    makeSearchResult(newestPages)
  )
  const queryData = await fetchQuery<HistoryPageSearchQueryTypes>(
    environment,
    HistoryPageSearchQuery,
    {pageSearch: null},
    {fetchPolicy: 'store-or-network'}
  ).toPromise()
  if (!queryData) throw new Error('The newest Pages are not in the store')
  jest.useFakeTimers()
  await act(async () =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <Suspense fallback='Searching'>
          <PageOptionsProbe queryRef={queryData} />
        </Suspense>
      </RelayEnvironmentProvider>
    )
  )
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
