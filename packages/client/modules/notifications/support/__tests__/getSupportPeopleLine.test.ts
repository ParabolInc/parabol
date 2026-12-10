import getSupportPeopleLine from '../getSupportPeopleLine'

const viewerId = 'user-jordan'
const jordan = {userId: viewerId, name: 'Jordan', isStaff: false}
const anaLopez = {userId: 'user-ana', name: 'Ana Lopez', isStaff: false}
const maya = {userId: null, name: 'Maya', isStaff: true}

test('You and Maya from Parabol', () => {
  expect(getSupportPeopleLine([jordan, maya], viewerId)).toBe('You and Maya from Parabol')
})

test('You, Ana Lopez, and Maya from Parabol', () => {
  expect(getSupportPeopleLine([maya, anaLopez, jordan], viewerId)).toBe(
    'You, Ana Lopez, and Maya from Parabol'
  )
})

test('staff are matched by isStaff, whether their userId is redacted or not', () => {
  const mayaSeenByStaff = {...maya, userId: 'user-maya'}
  expect(getSupportPeopleLine([jordan, mayaSeenByStaff], viewerId)).toBe(
    'You and Maya from Parabol'
  )
  expect(getSupportPeopleLine([jordan, maya], 'user-someone-else')).toBe(
    'Jordan and Maya from Parabol'
  )
})
