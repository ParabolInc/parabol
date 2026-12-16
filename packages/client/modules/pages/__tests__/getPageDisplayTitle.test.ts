import getPageDisplayTitle from '../getPageDisplayTitle'

test.each([
  ['Roadmap', false, 'Roadmap'],
  ['Escalation', true, 'Escalation'],
  ['', false, '<Untitled>'],
  [null, false, '<Untitled>'],
  ['', true, 'Synced block'],
  [null, true, 'Synced block']
] as const)(
  'a Page titled %p (synced block: %p) reads %s',
  (title, isSyncedBlock, displayTitle) => {
    expect(getPageDisplayTitle(title, isSyncedBlock)).toBe(displayTitle)
  }
)
