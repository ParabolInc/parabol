import getTaskStatusLabel from '../getTaskStatusLabel'

test.each([
  ['done', 'Done'],
  ['active', 'Active'],
  ['stuck', 'Stuck'],
  ['future', 'Future']
] as const)('names each status: %s', (status, expectedLabel) => {
  expect(getTaskStatusLabel(status, [])).toBe(expectedLabel)
})

test.each([
  ['a private task', 'active', ['private'], 'Active · Private'],
  ['an archived task', 'done', ['archived'], 'Done · Archived'],
  ['a private archived task', 'active', ['private', 'archived'], 'Active · Private · Archived']
] as const)(
  'names private and archived beside the status: %s',
  (_caseName, status, taskTags, expectedLabel) => {
    expect(getTaskStatusLabel(status, taskTags)).toBe(expectedLabel)
  }
)
