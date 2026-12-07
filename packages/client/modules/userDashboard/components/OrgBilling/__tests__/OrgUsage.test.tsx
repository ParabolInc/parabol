import '../../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {OrgUsage_organization$key} from '../../../../../__generated__/OrgUsage_organization.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../../tiptap/extensions/__tests__/installHappyDom'
import focusOutlineClassName from '../../../../../ui/focusOutlineClassName'
import sleep from '../../../../../utils/sleep'
import OrgUsage from '../OrgUsage'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))

const acmeUsage = {
  id: 'o1',
  allTeamsCount: 4,
  orgUserCount: {activeUserCount: 12, inactiveUserCount: 4}
}

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

const renderUsage = async () => {
  const router = createTestRouter({
    routes: {
      '/billing': <OrgUsage organizationRef={acmeUsage as unknown as OrgUsage_organization$key} />
    },
    initialEntry: '/billing'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
}

test('the counts are links to the Teams and Members tabs', async () => {
  await renderUsage()
  const countLinks = Array.from(container.querySelectorAll('a'))
  expect(countLinks.map((countLink) => countLink.getAttribute('href'))).toEqual([
    '/me/organizations/o1/teams',
    '/me/organizations/o1/members'
  ])
  expect(
    countLinks.map((countLink) => Array.from(countLink.children, ({textContent}) => textContent))
  ).toEqual([
    ['4', 'Total teams'],
    ['16', 'Total members']
  ])
  for (const countLink of countLinks) {
    expect(countLink.className).toContain(
      'cursor-pointer text-center text-accent hover:text-sky-600'
    )
    expect(countLink.className).toContain(focusOutlineClassName)
  }
})
