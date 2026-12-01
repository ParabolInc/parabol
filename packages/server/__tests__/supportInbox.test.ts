import getKysely from '../postgres/getKysely'
import {STAFF_REPLY_TEXT} from '../support/__tests__/supportSeed'
import SupportThreadId from '../support/SupportThreadId'
import {sendPublic} from './common'
import {seedForNewCustomer, superUserCookie} from './supportTestHelpers'

const pg = getKysely()

afterAll(async () => {
  await pg.destroy()
})

const STAFF_VIEW = `query SupportStaffView($id: ID!) { viewer { supportThread(id: $id) { members { userId isStaff email orgRole } lastMessage { plaintextContent isInternal } } } }`

test('a superuser sees each person’s email and role in the org, and a customer sees neither', async () => {
  const {customer, staff, threadId} = await seedForNewCustomer()
  const variables = {id: SupportThreadId.join(threadId)}
  const asStaff = await sendPublic({query: STAFF_VIEW, variables, cookie: superUserCookie(staff)})
  expect(asStaff.errors).toBeUndefined()
  expect(asStaff.data.viewer.supportThread.members).toEqual([
    {userId: customer.userId, isStaff: false, email: customer.email, orgRole: 'BILLING_LEADER'},
    {userId: staff.userId, isStaff: true, email: staff.email, orgRole: null}
  ])
  const asCustomer = await sendPublic({query: STAFF_VIEW, variables, cookie: customer.cookie})
  expect(asCustomer.errors).toBeUndefined()
  expect(asCustomer.data.viewer.supportThread.members).toEqual([
    {userId: customer.userId, isStaff: false, email: null, orgRole: null},
    {userId: null, isStaff: true, email: null, orgRole: null}
  ])
})

test('lastMessage is the latest message that is not an internal note, for staff and customers alike', async () => {
  const {customer, staff, threadId} = await seedForNewCustomer()
  for (const cookie of [customer.cookie, superUserCookie(staff)]) {
    const res = await sendPublic({
      query: STAFF_VIEW,
      variables: {id: SupportThreadId.join(threadId)},
      cookie
    })
    expect(res.errors).toBeUndefined()
    expect(res.data.viewer.supportThread.lastMessage).toEqual({
      plaintextContent: STAFF_REPLY_TEXT,
      isInternal: false
    })
  }
})
