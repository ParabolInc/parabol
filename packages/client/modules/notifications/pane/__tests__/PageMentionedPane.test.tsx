import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, useEffect, useState} from 'react'
import type {PageMentionedPane_notification$key} from '../../../../__generated__/PageMentionedPane_notification.graphql'
import PageMentionedPane from '../PageMentionedPane'
import setUpPaneInRouter from './setUpPaneInRouter'

const mockBreakpoint = {isWide: true}

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../../../hooks/useBreakpoint', () => ({
  __esModule: true,
  default: () => mockBreakpoint.isWide
}))
jest.mock('../../content/NotificationContentPicker', () =>
  jest
    .requireActual('./setUpPaneInRouter')
    .contentPickerRendering('../../content/PageMentionedContent')
)
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))
jest.mock('../../useRequestPageAccessFromNotification', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))
jest.mock('../NotificationPageExcerptRoot', () => ({
  __esModule: true,
  default: ({notificationId}: {notificationId: string}) =>
    jest.requireActual('react').createElement('div', {'data-excerpt-for': notificationId})
}))

const frozenNow = new Date('2026-12-08T12:00:00').getTime()
const {container, renderPaneInRouter, resolvedLine, sectionLabels, headerMeta} =
  setUpPaneInRouter(frozenNow)

beforeEach(() => {
  mockBreakpoint.isWide = true
})

const viewerAccess = {viewer: 'viewer', public: null}
const noAccess = {viewer: null, public: null}

const requestedAt = '2026-12-08T09:00:00'

interface ShownPage {
  access: object
  viewerAccessRequestedAt: string | null
}

const makeNotification = ({access, viewerAccessRequestedAt}: ShownPage) =>
  ({
    id: 'notification1',
    createdAt: '2026-12-08T10:00:00',
    mentionAuthor: {preferredName: 'Ana Lopez', picture: null},
    page: {
      id: 'page:7',
      title: 'Roadmap',
      isSyncedBlock: false,
      updatedAt: '2026-12-08T10:00:00',
      isDatabase: false,
      team: {name: 'Alpha'},
      ancestors: [],
      access,
      viewerAccessRequestedAt
    }
  }) as unknown as PageMentionedPane_notification$key

let changeShownPage: (page: ShownPage) => void = () => {}

const MentionPaneWithChangingPage = ({firstPage}: {firstPage: ShownPage}) => {
  const [page, setPage] = useState(firstPage)
  useEffect(() => {
    changeShownPage = setPage
  }, [])
  return <PageMentionedPane notification={makeNotification(page)} />
}

const renderPane = (access: object, viewerAccessRequestedAt: string | null = null) =>
  renderPaneInRouter(
    <PageMentionedPane notification={makeNotification({access, viewerAccessRequestedAt})} />
  )

const excerpt = () => container.querySelector('[data-excerpt-for]')
const openThePageLink = () =>
  Array.from(container.querySelectorAll('a')).find(
    ({textContent}) => textContent === 'Open the Page'
  )
const buttonLabelled = (label: string) =>
  Array.from(container.querySelectorAll('button')).find(({textContent}) => textContent === label)

test('shows who mentioned you, Open the Page and where you were mentioned', async () => {
  await renderPane(viewerAccess)
  expect(container.querySelector('h2')!.textContent).toBe('Ana Lopez mentioned you in Roadmap')
  expect(headerMeta()).toBe('2 hours ago')
  expect(openThePageLink()!.getAttribute('href')).toMatch(/\/pages\/roadmap-7#mention$/)
  expect(sectionLabels()).toEqual(['Where you were mentioned'])
  const mentionSection = container.querySelector('section')!
  expect(mentionSection.textContent).toContain('Alpha / Roadmap')
  expect(mentionSection.querySelector('h4')).toBeNull()
  expect(mentionSection.contains(excerpt())).toBe(true)
  expect(excerpt()!.getAttribute('data-excerpt-for')).toBe('notification1')
})

test('never asks for the excerpt without access', async () => {
  await renderPane(noAccess)
  expect(excerpt()).toBeNull()
  expect(openThePageLink()).toBeUndefined()
  expect(container.querySelector('h2')!.textContent).toBe(
    'Ana Lopez mentioned you in Roadmap, a Page you can’t open yet'
  )
  expect(sectionLabels()).toEqual(['The page'])
  expect(container.querySelector('section')!.textContent).toBe(
    'The pageRoadmap · Request access to read what Ana Lopez wrote.'
  )
})

test('asks for the excerpt through the public link', async () => {
  await renderPane({viewer: null, public: 'viewer'})
  expect(excerpt()!.getAttribute('data-excerpt-for')).toBe('notification1')
  expect(openThePageLink()).toBeDefined()
})

test('losing access swaps the excerpt for the lock', async () => {
  await renderPaneInRouter(
    <MentionPaneWithChangingPage
      firstPage={{access: viewerAccess, viewerAccessRequestedAt: null}}
    />
  )
  expect(excerpt()).not.toBeNull()
  await act(async () => changeShownPage({access: noAccess, viewerAccessRequestedAt: null}))
  expect(excerpt()).toBeNull()
  expect(sectionLabels()).toEqual(['The page'])
  expect(container.querySelector('section')!.textContent).toContain(
    'Request access to read what Ana Lopez wrote.'
  )
})

test('offers Request access without access', async () => {
  await renderPane(noAccess)
  expect(buttonLabelled('Request access')).toBeDefined()
  expect(openThePageLink()).toBeUndefined()
  expect(container.querySelector('textarea')).toBeNull()
  expect(resolvedLine()).toBeNull()
})

test('offers Open the Page, not Request access, with access', async () => {
  await renderPane(viewerAccess)
  expect(openThePageLink()).toBeDefined()
  expect(buttonLabelled('Request access')).toBeUndefined()
})

test('a sent request replaces the buttons with the green line', async () => {
  await renderPaneInRouter(
    <MentionPaneWithChangingPage firstPage={{access: noAccess, viewerAccessRequestedAt: null}} />
  )
  await act(async () => buttonLabelled('Request access')!.click())
  const sendButton = buttonLabelled('Send request')!
  act(() => sendButton.focus())
  expect(document.activeElement).toBe(sendButton)
  await act(async () => changeShownPage({access: noAccess, viewerAccessRequestedAt: requestedAt}))
  expect(sendButton.isConnected).toBe(false)
  expect(buttonLabelled('Request access')).toBeUndefined()
  expect(container.querySelector('textarea')).toBeNull()
  expect(resolvedLine()!.textContent).toBe(
    'Access requested. You can open Roadmap once an owner approves.'
  )
  expect(
    Array.from(
      container.querySelectorAll('[role="status"], h2'),
      (element) => element.getAttribute('role') ?? element.tagName
    )
  ).toEqual(['status', 'H2'])
  expect(document.activeElement).toBe(resolvedLine())
})

test('a request from an earlier visit shows the green line on load', async () => {
  await renderPane(noAccess, requestedAt)
  expect(resolvedLine()!.textContent).toBe(
    'Access requested. You can open Roadmap once an owner approves.'
  )
  expect(buttonLabelled('Request access')).toBeUndefined()
  expect(container.querySelector('textarea')).toBeNull()
  expect(sectionLabels()).toEqual(['The page'])
})

test('access granted after a request shows Open the Page and the excerpt', async () => {
  await renderPaneInRouter(
    <MentionPaneWithChangingPage
      firstPage={{access: noAccess, viewerAccessRequestedAt: requestedAt}}
    />
  )
  expect(resolvedLine()).not.toBeNull()
  expect(excerpt()).toBeNull()
  await act(async () =>
    changeShownPage({access: viewerAccess, viewerAccessRequestedAt: requestedAt})
  )
  expect(resolvedLine()).toBeNull()
  expect(openThePageLink()).toBeDefined()
  expect(excerpt()!.getAttribute('data-excerpt-for')).toBe('notification1')
  expect(sectionLabels()).toEqual(['Where you were mentioned'])
})

test('the heading takes focus on a phone', async () => {
  mockBreakpoint.isWide = false
  await renderPane(viewerAccess)
  expect(document.activeElement).toBe(container.querySelector('h2'))
})
