import {act} from 'react'
import type {useIsNotificationsEnabled_viewer$key} from '../../../__generated__/useIsNotificationsEnabled_viewer.graphql'
import sleep from '../../../utils/sleep'
import ActivitiesHistoryLink from '../ActivitiesHistoryLink'
import renderAtRoute from './renderAtRoute'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))

let consoleError: jest.SpyInstance

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  try {
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

const makeViewerRef = (...organizationFlags: boolean[]) =>
  ({
    organizations: organizationFlags.map((isNotificationsEnabled, index) => ({
      id: `org${index}`,
      isNotificationsEnabled
    }))
  }) as unknown as useIsNotificationsEnabled_viewer$key

const renderFooter = (viewerRef: useIsNotificationsEnabled_viewer$key) =>
  renderAtRoute('/meetings', {
    '/meetings': <ActivitiesHistoryLink viewerRef={viewerRef} />,
    '/me': null,
    '/notifications/history': null
  })

test.each([
  {
    who: 'people with Notifications',
    viewerRef: makeViewerRef(true),
    href: '/notifications/history'
  },
  {
    who: 'people with Notifications in one of their organizations',
    viewerRef: makeViewerRef(false, true),
    href: '/notifications/history'
  },
  {who: 'people without Notifications', viewerRef: makeViewerRef(false), href: '/me'}
])('sends $who to $href, with the line unchanged', async ({viewerRef, href}) => {
  const {container} = await renderFooter(viewerRef)
  expect(container.textContent).toBe('Looking for a past meeting? It is in History.')
  const links = container.querySelectorAll('a')
  expect(links).toHaveLength(1)
  expect(links[0]!.textContent).toBe('History')
  expect(links[0]!.getAttribute('href')).toBe(href)
})

test('draws the line and its link as today’s footer does', async () => {
  const {container} = await renderFooter(makeViewerRef(true))
  const line = container.querySelector('p')!
  expect(line.className.split(' ')).toEqual(
    expect.arrayContaining(['m-0', 'px-5', 'pt-1', 'text-fg-muted', 'text-sm', 'leading-5'])
  )
  expect(container.querySelector('a')!.className.split(' ')).toEqual(
    expect.arrayContaining(['font-semibold', 'text-accent-strong', 'underline'])
  )
})

test.each([
  {
    who: 'people with Notifications',
    viewerRef: makeViewerRef(true),
    path: '/notifications/history'
  },
  {who: 'people without Notifications', viewerRef: makeViewerRef(false), path: '/me'}
])('opens $path for $who', async ({viewerRef, path}) => {
  const {router, container} = await renderFooter(viewerRef)
  await act(async () => {
    container.querySelector('a')!.click()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe(path)
})
