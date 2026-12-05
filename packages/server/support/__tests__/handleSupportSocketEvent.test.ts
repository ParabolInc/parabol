import AuthToken from '../../database/types/AuthToken'
import handleSupportSocketEvent from '../handleSupportSocketEvent'
import publishSupportStaffPresence from '../publishSupportStaffPresence'
import stopSupportTyping from '../stopSupportTyping'

jest.mock('../publishSupportStaffPresence', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../stopSupportTyping', () => ({__esModule: true, default: jest.fn()}))

const staffToken = new AuthToken({sub: 'socketStaff', tms: [], rol: 'su'})
const customerToken = new AuthToken({sub: 'socketCustomer', tms: []})

beforeEach(() => {
  jest.clearAllMocks()
  process.env.SUPPORT_CHAT_ENABLED = 'true'
})

test('staff go online on their first socket and offline on their last', async () => {
  await handleSupportSocketEvent('firstConnect', staffToken, 'socket1')
  await handleSupportSocketEvent('lastClose', staffToken, 'socket1')
  expect(jest.mocked(publishSupportStaffPresence).mock.calls).toEqual([
    ['socketStaff', true],
    ['socketStaff', false]
  ])
})

test('customers publish no presence', async () => {
  await handleSupportSocketEvent('firstConnect', customerToken, 'socket1')
  await handleSupportSocketEvent('lastClose', customerToken, 'socket1')
  expect(publishSupportStaffPresence).not.toHaveBeenCalled()
})

test('every closed socket stops its typing', async () => {
  await handleSupportSocketEvent('close', customerToken, 'socket1')
  expect(stopSupportTyping).toHaveBeenCalledWith('socketCustomer', 'socket1')
  expect(publishSupportStaffPresence).not.toHaveBeenCalled()
})

test('nothing happens while support chat is off', async () => {
  process.env.SUPPORT_CHAT_ENABLED = 'false'
  await handleSupportSocketEvent('firstConnect', staffToken, 'socket1')
  await handleSupportSocketEvent('close', staffToken, 'socket1')
  expect(publishSupportStaffPresence).not.toHaveBeenCalled()
  expect(stopSupportTyping).not.toHaveBeenCalled()
})
