import getAddableSupportPeople from '../getAddableSupportPeople'

const people = [
  {userId: 'u1', name: 'Jordan', email: 'jordan@acme.co'},
  {userId: 'u2', name: 'Ana Lopez', email: 'ana@acme.co'},
  {userId: 'u3', name: 'priya', email: 'priya@acme.co'}
]

test('people already in the thread are left out, and the rest sort by name', () => {
  expect(getAddableSupportPeople(people, ['u1'], '').map(({userId}) => userId)).toEqual([
    'u2',
    'u3'
  ])
})

test('the search matches a name or an email, in any case', () => {
  expect(getAddableSupportPeople(people, [], 'LOPEZ').map(({userId}) => userId)).toEqual(['u2'])
  expect(getAddableSupportPeople(people, [], 'priya@').map(({userId}) => userId)).toEqual(['u3'])
  expect(getAddableSupportPeople(people, [], 'nobody')).toEqual([])
})
