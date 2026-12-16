import getSupportPeopleAvatars from '../getSupportPeopleAvatars'

const viewerId = 'user-ana'
const ana = {userId: viewerId, name: 'Ana', isStaff: false}
const ben = {userId: 'user-ben', name: 'Ben', isStaff: false}
const cleo = {userId: 'user-cleo', name: 'Cleo', isStaff: false}
const maya = {userId: null, name: 'Maya', isStaff: true}
const sam = {userId: null, name: 'Sam', isStaff: true}

const namesOf = (members: readonly {name: string}[]) => members.map(({name}) => name)

test('a three-person thread where staff joined last shows You and the Parabol mark', () => {
  expect(namesOf(getSupportPeopleAvatars([ana, ben, maya], viewerId))).toEqual(['Ana', 'Maya'])
})

test('a viewer who joined after a colleague still comes first', () => {
  expect(namesOf(getSupportPeopleAvatars([ben, maya, ana], viewerId))).toEqual(['Ana', 'Maya'])
})

test('the staff member shown is the newest one', () => {
  expect(namesOf(getSupportPeopleAvatars([ana, maya, sam], viewerId))).toEqual(['Ana', 'Sam'])
})

test('with no staff member yet the second avatar is another customer', () => {
  expect(namesOf(getSupportPeopleAvatars([ben, ana, cleo], viewerId))).toEqual(['Ana', 'Ben'])
})

test('a viewer outside the thread sees the first customer and the staff member', () => {
  expect(namesOf(getSupportPeopleAvatars([ben, cleo, maya], 'user-someone-else'))).toEqual([
    'Ben',
    'Maya'
  ])
})

test('a lone member is the only avatar', () => {
  expect(namesOf(getSupportPeopleAvatars([ana], viewerId))).toEqual(['Ana'])
})
