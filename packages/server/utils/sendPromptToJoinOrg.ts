import generateUID from '../generateUID'
import type {DataLoaderWorker} from '../graphql/graphql'
import insertAndPublishNotifications from '../notifications/insertAndPublishNotifications'
import type {User} from '../postgres/types'
import getDomainFromEmail from './getDomainFromEmail'
import isRequestToJoinDomainAllowed from './isRequestToJoinDomainAllowed'

const sendPromptToJoinOrg = async (
  newUser: Pick<User, 'id' | 'email' | 'identities'>,
  dataLoader: DataLoaderWorker
) => {
  const {id: userId, email} = newUser
  const activeDomain = getDomainFromEmail(email)

  if (!(await isRequestToJoinDomainAllowed(activeDomain, newUser, dataLoader))) {
    return
  }

  await insertAndPublishNotifications([
    {
      id: generateUID(),
      type: 'PROMPT_TO_JOIN_ORG',
      userId,
      activeDomain
    }
  ])
}

export default sendPromptToJoinOrg
