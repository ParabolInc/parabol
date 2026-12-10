import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, useState} from 'react'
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
jest.mock('../NotificationPageExcerptRoot', () => ({
  __esModule: true,
  default: ({notificationId}: {notificationId: string}) =>
    jest.requireActual('react').createElement('div', {'data-excerpt-for': notificationId})
}))

const frozenNow = new Date('2026-12-08T12:00:00').getTime()
const {container, renderPaneInRouter, sectionLabels, headerMeta} = setUpPaneInRouter(frozenNow)

beforeEach(() => {
  mockBreakpoint.isWide = true
})

const viewerAccess = {viewer: 'viewer', public: null}
const noAccess = {viewer: null, public: null}

const makeNotification = (access: object, pageChanges: object = {}) =>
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
      ...pageChanges,
      access
    }
  }) as unknown as PageMentionedPane_notification$key

let changeShownAccess: (access: object) => void = () => {}

const MentionPaneWithChangingAccess = () => {
  const [access, setAccess] = useState<object>(viewerAccess)
  changeShownAccess = setAccess
  return <PageMentionedPane notification={makeNotification(access)} />
}

const renderPane = (access: object, pageChanges: object = {}) =>
  renderPaneInRouter(<PageMentionedPane notification={makeNotification(access, pageChanges)} />)

const excerpt = () => container.querySelector('[data-excerpt-for]')
const openThePageLink = () =>
  Array.from(container.querySelectorAll('a')).find(
    ({textContent}) => textContent === 'Open the Page'
  )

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
  await renderPaneInRouter(<MentionPaneWithChangingAccess />)
  expect(excerpt()).not.toBeNull()
  await act(async () => changeShownAccess(noAccess))
  expect(excerpt()).toBeNull()
  expect(sectionLabels()).toEqual(['The page'])
  expect(container.querySelector('section')!.textContent).toContain(
    'Request access to read what Ana Lopez wrote.'
  )
})

test('the heading takes focus on a phone', async () => {
  mockBreakpoint.isWide = false
  await renderPane(viewerAccess)
  expect(document.activeElement).toBe(container.querySelector('h2'))
})
