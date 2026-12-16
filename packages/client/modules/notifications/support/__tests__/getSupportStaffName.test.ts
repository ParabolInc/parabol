import getSupportStaffName from '../getSupportStaffName'

const jordan = {name: 'Jordan', isStaff: false}
const maya = {name: 'Maya', isStaff: true}
const sam = {name: 'Sam', isStaff: true}

test('names the staff member added last', () => {
  expect(getSupportStaffName([jordan, maya, sam])).toBe('Sam')
})

test('is null while no staff member is in the conversation', () => {
  expect(getSupportStaffName([jordan])).toBeNull()
})
