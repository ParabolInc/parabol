import {verifyMassInviteToken} from '../../../utils/massInviteToken'
import type {QueryResolvers} from '../resolverTypes'

const massInvitationResolver: QueryResolvers['massInvitation'] = async (
  _source,
  {token},
  {dataLoader}
) => {
  const tokenRes = await verifyMassInviteToken(token, dataLoader)
  const {inviter, team} = tokenRes
  return {
    errorType: 'error' in tokenRes ? tokenRes.error : null,
    inviterName: inviter?.preferredName,
    teamId: team?.id,
    teamName: team?.name
  }
}

export default massInvitationResolver
