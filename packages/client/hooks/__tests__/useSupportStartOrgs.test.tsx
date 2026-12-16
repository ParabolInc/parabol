import '../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {useSupportStartOrgs_viewer$key} from '../../__generated__/useSupportStartOrgs_viewer.graphql'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import useSupportStartOrgs from '../useSupportStartOrgs'

let mockViewer: object | null

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: () => mockViewer
}))

let root: Root
let container: HTMLElement
let startOrgs: ReturnType<typeof useSupportStartOrgs>

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  Object.assign(happyWindow, {__ACTION__: {SUPPORT_CHAT_ENABLED: true}})
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  Reflect.deleteProperty(happyWindow, '__ACTION__')
})

const viewerRef = {} as useSupportStartOrgs_viewer$key

const SupportStartOrgsProbe = () => {
  startOrgs = useSupportStartOrgs(viewerRef)
  return null
}

const readStartOrgs = async (organizations: object[]) => {
  mockViewer = {organizations}
  await act(async () => root.render(<SupportStartOrgsProbe />))
  return startOrgs
}

const acme = {id: 'org-acme', name: 'Acme', isSupportRolloutEnabled: true}
const globex = {id: 'org-globex', name: 'Globex', isSupportRolloutEnabled: true}
const initech = {id: 'org-initech', name: 'Initech', isSupportRolloutEnabled: false}

test('lists flagged orgs by name', async () => {
  expect(await readStartOrgs([globex, initech, acme])).toEqual([
    {id: 'org-acme', name: 'Acme'},
    {id: 'org-globex', name: 'Globex'}
  ])
})

test('is empty with chat off, even for a flagged org', async () => {
  Object.assign(happyWindow, {__ACTION__: {SUPPORT_CHAT_ENABLED: false}})
  expect(await readStartOrgs([acme, globex])).toEqual([])
})

test('is empty when no org is flagged', async () => {
  expect(await readStartOrgs([initech])).toEqual([])
  expect(await readStartOrgs([])).toEqual([])
})

test('is empty before the viewer has loaded', async () => {
  mockViewer = null
  await act(async () => root.render(<SupportStartOrgsProbe />))
  expect(startOrgs).toEqual([])
})
