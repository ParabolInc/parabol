import '../../../tiptap/extensions/__tests__/installHappyDom'
import {GQLID} from '../../../utils/GQLID'
import PageMentionedContent from '../content/PageMentionedContent'
import {captureNotificationContent} from './captureNotificationContent'

let mockFragmentData: object

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () => ({})
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: () => mockFragmentData
}))

const viewerRoadmapAccess = {viewer: 'viewer', public: null}
const noAccess = {viewer: null, public: null}

const anaMentionsYouInRoadmap = {
  mentionAuthor: {preferredName: 'Ana Lopez', picture: 'ana.png'},
  page: {
    id: GQLID.toKey(7, 'page'),
    title: 'Roadmap',
    isSyncedBlock: false,
    access: viewerRoadmapAccess
  }
}

const capturePageMentionContent = (pageChanges: object = {}) => {
  mockFragmentData = {
    ...anaMentionsYouInRoadmap,
    page: {...anaMentionsYouInRoadmap.page, ...pageChanges}
  }
  return captureNotificationContent((render) => (
    <PageMentionedContent notification={{} as never}>{render}</PageMentionedContent>
  ))
}

test('names the author and the Page, and opens the Page at the mention', () => {
  const {content, messageText, boldTexts} = capturePageMentionContent()
  expect(messageText).toBe('Ana Lopez mentioned you in Roadmap')
  expect(boldTexts).toEqual(['Ana Lopez', 'Roadmap'])
  expect(content.place).toBe('Roadmap')
  expect(content.avatar).toEqual({kind: 'person', picture: 'ana.png'})
  expect(content.action).toEqual({label: 'Open the Page', href: '/pages/roadmap-7#mention'})
})

test('says the Page can’t be opened yet, and offers nothing to open, without access', () => {
  const {content, messageText, boldTexts} = capturePageMentionContent({access: noAccess})
  expect(messageText).toBe('Ana Lopez mentioned you in Roadmap, a Page you can’t open yet')
  expect(boldTexts).toEqual(['Ana Lopez', 'Roadmap'])
  expect(content.action).toBeNull()
  expect(content.place).toBe('Roadmap')
})

test('a Page open through its public link offers Open the Page', () => {
  const {content, messageText} = capturePageMentionContent({
    access: {viewer: null, public: 'viewer'}
  })
  expect(messageText).toBe('Ana Lopez mentioned you in Roadmap')
  expect(content.action).toEqual({label: 'Open the Page', href: '/pages/roadmap-7#mention'})
})

test('a Page whose access has not loaded offers nothing to open', () => {
  const {content} = capturePageMentionContent({access: {viewer: undefined, public: undefined}})
  expect(content.action).toBeNull()
})

test('an untitled synced block reads a synced block', () => {
  const {content, messageText, boldTexts} = capturePageMentionContent({
    title: '',
    isSyncedBlock: true
  })
  expect(messageText).toBe('Ana Lopez mentioned you in a synced block')
  expect(boldTexts).toEqual(['Ana Lopez'])
  expect(content.place).toBeNull()
  expect(content.action).toEqual({label: 'Open the Page', href: '/pages/7#mention'})
})

test('an untitled synced block reads a synced block you can’t open yet, without access', () => {
  const {content, messageText} = capturePageMentionContent({
    title: '',
    isSyncedBlock: true,
    access: noAccess
  })
  expect(messageText).toBe('Ana Lopez mentioned you in a synced block you can’t open yet')
  expect(content.action).toBeNull()
})

test('a titled synced block names its title', () => {
  const {messageText, boldTexts} = capturePageMentionContent({
    title: 'Escalation',
    isSyncedBlock: true
  })
  expect(messageText).toBe('Ana Lopez mentioned you in Escalation')
  expect(boldTexts).toEqual(['Ana Lopez', 'Escalation'])
})

test('an untitled Page reads <Untitled>', () => {
  const {messageText, boldTexts, content} = capturePageMentionContent({title: null})
  expect(messageText).toBe('Ana Lopez mentioned you in <Untitled>')
  expect(boldTexts).toEqual(['Ana Lopez', '<Untitled>'])
  expect(content.place).toBeNull()
})

test('an access request resolves the row', () => {
  const {content, messageText} = capturePageMentionContent({
    access: noAccess,
    viewerAccessRequestedAt: '2026-12-08T09:00:00'
  })
  expect(content.resolvedLabel).toBe('Access requested')
  expect(content.resolvedSentence).toBe(
    'Access requested. You can open Roadmap once an owner approves.'
  )
  expect(messageText).toBe('Ana Lopez mentioned you in Roadmap, a Page you can’t open yet')
  expect(content.action).toBeNull()
})

test('an access request for an untitled synced block names it a synced block', () => {
  const {content} = capturePageMentionContent({
    title: '',
    isSyncedBlock: true,
    access: noAccess,
    viewerAccessRequestedAt: '2026-12-08T09:00:00'
  })
  expect(content.resolvedSentence).toBe(
    'Access requested. You can open a synced block once an owner approves.'
  )
})

test('a Page nobody asked for access to is not resolved', () => {
  const {content} = capturePageMentionContent({access: noAccess, viewerAccessRequestedAt: null})
  expect(content.resolvedLabel).toBeUndefined()
  expect(content.resolvedSentence).toBeUndefined()
})

test('once the Page opens, an old request no longer shows', () => {
  const {content} = capturePageMentionContent({viewerAccessRequestedAt: '2026-12-08T09:00:00'})
  expect(content.resolvedLabel).toBeUndefined()
  expect(content.resolvedSentence).toBeUndefined()
  expect(content.action).toEqual({label: 'Open the Page', href: '/pages/roadmap-7#mention'})
})
