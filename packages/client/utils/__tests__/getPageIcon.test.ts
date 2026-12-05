import {Description, FileOpen, Storage} from '../../ui/icons'
import {getPageIcon} from '../getPageIcon'

test('an emoji title shows its emoji', () => {
  expect(getPageIcon('🚀 Launch', {isDatabase: false, isCanonical: true})).toEqual({
    emoji: '🚀',
    Icon: null
  })
})

test('an emoji title keeps its emoji for a link elsewhere and a database', () => {
  expect(getPageIcon('🚀 Launch', {isDatabase: false, isCanonical: false})).toEqual({
    emoji: '🚀',
    Icon: null
  })
  expect(getPageIcon('🚀 Launch', {isDatabase: true, isCanonical: true})).toEqual({
    emoji: '🚀',
    Icon: null
  })
})

test('a database shows the storage icon, a Page the document icon, a link elsewhere the open-file icon', () => {
  expect(getPageIcon('Roadmap', {isDatabase: true, isCanonical: true})).toEqual({
    emoji: null,
    Icon: Storage
  })
  expect(getPageIcon('Roadmap', {isDatabase: false, isCanonical: true})).toEqual({
    emoji: null,
    Icon: Description
  })
  expect(getPageIcon('Roadmap', {isDatabase: false, isCanonical: false})).toEqual({
    emoji: null,
    Icon: FileOpen
  })
  expect(getPageIcon('Roadmap', {isDatabase: true, isCanonical: false})).toEqual({
    emoji: null,
    Icon: FileOpen
  })
})

test('an untitled Page shows the document icon', () => {
  expect(getPageIcon(null, {isDatabase: false, isCanonical: true})).toEqual({
    emoji: null,
    Icon: Description
  })
  expect(getPageIcon('', {isDatabase: false, isCanonical: true})).toEqual({
    emoji: null,
    Icon: Description
  })
})
