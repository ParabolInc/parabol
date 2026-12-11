import {
  createOperationDescriptor,
  Environment,
  getRequest,
  Network,
  Observable,
  RecordSource,
  Store
} from 'relay-runtime'
import warmPageDocQuery from '../../__generated__/warmPageDocQuery.graphql'
import {providerManager} from '../../tiptap/providerManager'
import warmPageDoc from '../warmPageDoc'

jest.mock('../../tiptap/providerManager', () => ({providerManager: {get: jest.fn()}}))
// jest doesn't run the Relay macro, so the warm-up's query is its compiled artifact
jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () => jest.requireActual('../../__generated__/warmPageDocQuery.graphql').default
}))

const pageId = 'page:3470877445'

const makeEnvironment = () =>
  new Environment({
    network: Network.create(() => Observable.create(() => {})),
    store: new Store(new RecordSource())
  })

// stands in for the page's own query answering
const storePage = (environment: Environment, page: Record<string, unknown> | null) => {
  const operation = createOperationDescriptor(getRequest(warmPageDocQuery), {pageId})
  environment.commitPayload(operation, {public: {page}})
}

beforeEach(() => {
  jest.mocked(providerManager.get).mockClear()
})

test("opens the doc once the page's query says the viewer can see the page", () => {
  const environment = makeEnvironment()
  storePage(environment, {id: pageId, access: {viewer: 'editor', public: null}})
  warmPageDoc(environment, pageId)
  expect(providerManager.get).toHaveBeenCalledWith(pageId)
})

test('opens a public page for a viewer with no role of their own', () => {
  const environment = makeEnvironment()
  storePage(environment, {id: pageId, access: {viewer: null, public: 'viewer'}})
  warmPageDoc(environment, pageId)
  expect(providerManager.get).toHaveBeenCalledWith(pageId)
})

test("leaves the doc alone before the page's query has answered", () => {
  warmPageDoc(makeEnvironment(), pageId)
  expect(providerManager.get).not.toHaveBeenCalled()
})

test("leaves the doc alone for a page the viewer can't open", () => {
  const environment = makeEnvironment()
  storePage(environment, {id: pageId, access: {viewer: null, public: null}})
  warmPageDoc(environment, pageId)
  expect(providerManager.get).not.toHaveBeenCalled()
})

test('leaves the doc alone when the page does not exist', () => {
  const environment = makeEnvironment()
  storePage(environment, null)
  warmPageDoc(environment, pageId)
  expect(providerManager.get).not.toHaveBeenCalled()
})
