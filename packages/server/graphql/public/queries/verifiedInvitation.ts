import dns, {type MxRecord} from 'dns'
import {InvitationTokenError} from 'parabol-client/types/constEnums'
import {AuthIdentityTypeEnum} from '../../../../client/types/constEnums'
import getKysely from '../../../postgres/getKysely'
import {getUserByEmail} from '../../../postgres/queries/getUsersByEmails'
import type {User} from '../../../postgres/types'
import getBestInvitationMeeting from '../../../utils/getBestInvitationMeeting'
import getSAMLURLFromEmail from '../../../utils/getSAMLURLFromEmail'
import type {QueryResolvers} from '../resolverTypes'

const getIsGoogleProvider = async (user: User | null, email: string) => {
  const identities = user?.identities
  if (identities) {
    return !!identities.find((identity) => identity.type === AuthIdentityTypeEnum.GOOGLE)
  }
  const [, domain] = email.split('@') as [string, string]
  let res
  try {
    res = await dns.promises.resolveMx(domain)
  } catch {
    return false
  }
  const [mxRecord] = res as MxRecord[]
  const exchange = (mxRecord && mxRecord.exchange) || ''
  return exchange.toLowerCase().endsWith('google.com')
}

const verifiedInvitationResolver: QueryResolvers['verifiedInvitation'] = async (
  _source,
  {token},
  {dataLoader}
) => {
  const pg = getKysely()
  const now = new Date()
  const teamInvitation = await pg
    .selectFrom('TeamInvitation')
    .selectAll()
    .where('token', '=', token)
    .where('isMassInvite', '=', false)
    .limit(1)
    .executeTakeFirst()

  if (!teamInvitation) return {errorType: InvitationTokenError.NOT_FOUND}
  const {
    email,
    acceptedAt,
    expiresAt,
    invitedBy,
    meetingId: maybeMeetingId,
    teamId
  } = teamInvitation
  const [team, inviter] = await Promise.all([
    dataLoader.get('teams').loadNonNull(teamId),
    dataLoader.get('users').load(invitedBy)
  ])
  const bestMeeting = await getBestInvitationMeeting(teamId, maybeMeetingId, dataLoader)
  const meetingType = bestMeeting?.meetingType ?? null
  const meetingId = bestMeeting?.id ?? null
  const meetingName = bestMeeting?.name ?? null

  // if the inviter is not in our system anymore, their invites should be expired, too
  if (!inviter || team.isArchived) {
    return {
      errorType: InvitationTokenError.EXPIRED,
      teamName: team.name,
      inviterName: inviter?.preferredName,
      inviterEmail: inviter?.email
    }
  }

  if (acceptedAt) {
    return {
      errorType: InvitationTokenError.ALREADY_ACCEPTED,
      teamName: team.name,
      meetingName,
      meetingId,
      meetingType,
      inviterName: inviter.preferredName,
      inviterEmail: inviter.email,
      teamInvitation
    }
  }

  if (expiresAt < now) {
    return {
      errorType: InvitationTokenError.EXPIRED,
      teamName: team.name,
      inviterName: inviter.preferredName,
      inviterEmail: inviter.email
    }
  }

  const invitee = await getUserByEmail(email)
  const ssoURL = await getSAMLURLFromEmail(email, dataLoader, true)
  const isGoogle = await getIsGoogleProvider(invitee, email)
  return {
    ssoURL,
    teamName: team.name,
    meetingName,
    meetingType,
    inviterName: inviter.preferredName,
    inviterEmail: inviter.email,
    teamInvitation,
    isGoogle,
    userId: invitee?.id ?? null,
    user: invitee
  }
}

export default verifiedInvitationResolver
