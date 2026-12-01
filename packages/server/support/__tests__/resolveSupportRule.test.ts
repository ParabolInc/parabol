import AuthToken from '../../database/types/AuthToken'
import getKysely from '../../postgres/getKysely'
import doc from './doc'
import resolveSupportRule from './resolveSupportRule'

const originalSupportChatEnabled = process.env.SUPPORT_CHAT_ENABLED

beforeAll(() => {
  process.env.SUPPORT_CHAT_ENABLED = 'true'
})

afterAll(async () => {
  if (originalSupportChatEnabled === undefined) delete process.env.SUPPORT_CHAT_ENABLED
  else process.env.SUPPORT_CHAT_ENABLED = originalSupportChatEnabled
  await getKysely().destroy()
})

test('a rule that throws rejects, as it does in the server, instead of answering false', async () => {
  await expect(
    resolveSupportRule('Mutation', 'addSupportMessage', {
      authToken: new AuthToken({sub: 'supportRuleViewer', tms: []}),
      args: {content: doc('Missing its thread id')}
    })
  ).rejects.toThrow()
})
