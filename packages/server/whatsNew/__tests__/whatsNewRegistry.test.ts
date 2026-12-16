import fs from 'fs'
import ms from 'ms'
import path from 'path'
import {FEATURE_FLAGS, getFeatureFlag} from '../../utils/featureFlags'
import type {WhatsNewEntryDefinition} from '../WhatsNewEntryDefinition'
import whatsNewEntries from '../whatsNewEntries'
import fixtureEntry from './fixtures/fixtureEntry'

const entriesDir = path.join(__dirname, '../entries')

const entryFileNames = fs.existsSync(entriesDir)
  ? fs
      .readdirSync(entriesDir)
      .filter((fileName) => fileName.endsWith('.ts'))
      .map((fileName) => path.basename(fileName, '.ts'))
  : []

const entriesWithFileNames = entryFileNames.map((fileName): [string, WhatsNewEntryDefinition] => [
  fileName,
  require(path.join(entriesDir, fileName)).default
])

const getEntryProblems = (entry: WhatsNewEntryDefinition, fileName: string): string[] => {
  const problems: string[] = []
  const {id, title, body, image, thumbnail, media, action, writtenAt, expiresInDays, needs} = entry
  if (!/^[a-z][A-Za-z0-9]{2,99}$/.test(id))
    problems.push('id: must be camelCase, 3 to 100 characters')
  if (id !== fileName) problems.push(`id: must equal the file name ${fileName}`)
  if (!title.trim()) problems.push('title: must not be empty')
  if (body.length === 0 || body.some((paragraph) => !paragraph.trim()))
    problems.push('body: needs at least one paragraph and none may be empty')
  if (!new RegExp(`^${id}-[1-9][0-9]*\\.(png|jpg)$`).test(path.basename(image.src)))
    problems.push(`image: must be named ${id}-<n>.png or ${id}-<n>.jpg`)
  if (!image.alt.trim()) problems.push('image.alt: must not be empty')
  if (
    thumbnail &&
    !new RegExp(`^${id}-[1-9][0-9]*\\.(png|jpg)$`).test(path.basename(thumbnail.src))
  )
    problems.push(`thumbnail: must be named ${id}-<n>.png or ${id}-<n>.jpg`)
  if (!action.label.trim()) problems.push('action.label: must not be empty')
  if (!/^\/(?![/\\])\S*$/.test(action.path)) problems.push('action.path: must be an in-app path')
  if (media) {
    if (!/^https:\/\/\S+$/.test(media.url)) problems.push('media.url: must be an https URL')
    if (!media.label.trim()) problems.push('media.label: must not be empty')
  }
  if (Number.isNaN(writtenAt.getTime())) problems.push('writtenAt: must be a valid date')
  if (!Number.isInteger(expiresInDays) || expiresInDays < 1)
    problems.push('expiresInDays: must be an integer of at least 1')
  if (needs) {
    const flag = getFeatureFlag(needs)
    if (!flag) {
      problems.push(`needs: ${needs} is not a feature flag`)
    } else if (flag.expiresAt.getTime() < writtenAt.getTime() + ms(`${expiresInDays}d`)) {
      problems.push(`needs: ${needs} expires before this entry would`)
    }
  }
  return problems
}

for (const [fileName, entry] of entriesWithFileNames) {
  test(`${fileName} is a valid entry`, () => {
    expect(getEntryProblems(entry, fileName)).toEqual([])
  })
}

test('the fixture is a valid entry and its image and thumbnail load', () => {
  expect(getEntryProblems(fixtureEntry, 'fixtureEntry')).toEqual([])
  expect(path.basename(fixtureEntry.image.src)).toBe('fixtureEntry-1.png')
  expect(path.basename(fixtureEntry.thumbnail!.src)).toBe('fixtureEntry-2.png')
})

test('an entry without a thumbnail is valid', () => {
  const {thumbnail: _thumbnail, ...entryWithoutThumbnail} = fixtureEntry
  expect(getEntryProblems(entryWithoutThumbnail, 'fixtureEntry')).toEqual([])
})

test('a thumbnail named like an image is accepted', () => {
  const entryWithJpgThumbnail = {...fixtureEntry, thumbnail: {src: 'fixtureEntry-3.jpg'}}
  expect(getEntryProblems(entryWithJpgThumbnail, 'fixtureEntry')).toEqual([])
})

test('every entry file is registered and every registered entry has a file', () => {
  expect(whatsNewEntries.map(({id}) => id).sort()).toEqual([...entryFileNames].sort())
})

test('ids are unique', () => {
  const ids = [...whatsNewEntries.map(({id}) => id), fixtureEntry.id]
  expect(new Set(ids).size).toBe(ids.length)
})

test.each<[string, WhatsNewEntryDefinition, string]>([
  ['id', {...fixtureEntry, id: 'Fixture'}, 'Fixture'],
  ['id', fixtureEntry, 'someOtherFile'],
  ['image', {...fixtureEntry, image: {src: 'otherEntry-1.png', alt: 'x'}}, 'fixtureEntry'],
  ['thumbnail', {...fixtureEntry, thumbnail: {src: 'otherEntry-2.png'}}, 'fixtureEntry'],
  ['thumbnail', {...fixtureEntry, thumbnail: {src: 'fixtureEntry-2.gif'}}, 'fixtureEntry'],
  ['action.path', {...fixtureEntry, action: {label: 'Go', path: '//evil.example'}}, 'fixtureEntry'],
  [
    'media.url',
    {...fixtureEntry, media: {url: 'http://loom.com/share/x', label: '0:42'}},
    'fixtureEntry'
  ],
  ['body', {...fixtureEntry, body: []}, 'fixtureEntry'],
  ['writtenAt', {...fixtureEntry, writtenAt: new Date('not a date')}, 'fixtureEntry'],
  ['expiresInDays', {...fixtureEntry, expiresInDays: 1.5}, 'fixtureEntry']
])('a bad %s is reported', (field, entry, fileName) => {
  expect(getEntryProblems(entry, fileName).some((problem) => problem.startsWith(field))).toBe(true)
})

const anyFlag = Object.values(FEATURE_FLAGS)[0]

if (anyFlag) {
  test('a needs flag that expires before the entry would is reported', () => {
    const entryNeedingFlag: WhatsNewEntryDefinition = {
      ...fixtureEntry,
      needs: anyFlag.featureName,
      writtenAt: new Date(anyFlag.expiresAt.getTime() - ms('10d')),
      expiresInDays: 11
    }
    expect(
      getEntryProblems(entryNeedingFlag, 'fixtureEntry').some((problem) =>
        problem.startsWith('needs')
      )
    ).toBe(true)
  })

  test('a needs flag that lasts until the entry ends is accepted', () => {
    const entryNeedingFlag: WhatsNewEntryDefinition = {
      ...fixtureEntry,
      needs: anyFlag.featureName,
      writtenAt: new Date(anyFlag.expiresAt.getTime() - ms('10d')),
      expiresInDays: 10
    }
    expect(getEntryProblems(entryNeedingFlag, 'fixtureEntry')).toEqual([])
  })
}
