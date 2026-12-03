import type {WhatsNewEntryDefinition} from '../../WhatsNewEntryDefinition'
import fixtureEntryImage from './images/fixtureEntry-1.png'

const fixtureEntry: WhatsNewEntryDefinition = {
  id: 'fixtureEntry',
  title: 'Fixture entry',
  body: ['This entry exists only for tests.'],
  image: {src: fixtureEntryImage, alt: 'A one-pixel test image'},
  action: {label: 'Open Pages', path: '/pages'},
  writtenAt: new Date('2026-11-29T00:00:00+00:00'),
  expiresInDays: 30
}

export default fixtureEntry
