import {ContactInfo} from 'parabol-client/types/constEnums'
import getMailManager from '../../../email/getMailManager'
import getKysely from '../../../postgres/getKysely'
import {Logger} from '../../../utils/Logger'
import type {DataLoaderWorker} from '../../graphql'
import isValid from '../../isValid'
import type {MutationResolvers} from '../resolverTypes'
import {getSAMLCertExpiration} from './helpers/getSAMLCertExpiration'

const subject = 'ACTION REQUIRED: Your SAML Certificate is Expiring'
const body = `Your SAML certificate is about to expire. Please update it in Parabol or send a new certificate to ${ContactInfo.EMAIL_LOVE} so your team can keep using Parabol.`

const getOrgAdminsAndBillingLeaders = async (
  orgId: string | null,
  dataLoader: DataLoaderWorker
) => {
  if (!orgId) return []
  const userIds = await dataLoader.get('billingLeadersIdsByOrgId').load(orgId)
  const users = await dataLoader.get('users').loadMany(userIds)
  return users.filter(isValid).filter(({isRemoved}) => !isRemoved)
}

const sendSAMLCertExpirationEmails: MutationResolvers['sendSAMLCertExpirationEmails'] = async (
  _source,
  {expiresBefore},
  {dataLoader}
) => {
  const now = new Date()
  const samlIdsWithMetadata = await getKysely()
    .selectFrom('SAML')
    .select('id')
    .where('metadata', 'is not', null)
    .execute()
  const samls = (
    await dataLoader.get('saml').loadMany(samlIdsWithMetadata.map(({id}) => id))
  ).filter(isValid)
  const expiringSAMLs = samls.filter(({metadata}) => {
    const expiresAt = metadata ? getSAMLCertExpiration(metadata) : null
    return !!expiresAt && expiresAt > now && expiresAt <= expiresBefore
  })
  const recipientsBySAML = await Promise.all(
    expiringSAMLs.map(async (saml) => ({
      saml,
      recipients: await getOrgAdminsAndBillingLeaders(saml.orgId, dataLoader)
    }))
  )
  const unwarnedSAMLIds = recipientsBySAML
    .filter(({recipients}) => recipients.length === 0)
    .map(({saml}) => saml.id)
  if (unwarnedSAMLIds.length > 0) {
    Logger.warn('No org admin or billing leader to email about expiring SAML certificates', {
      extras: {samlIds: unwarnedSAMLIds}
    })
  }
  const recipientEmails = new Set(
    recipientsBySAML.flatMap(({recipients}) => recipients.map(({email}) => email))
  )
  const mailManager = await getMailManager()
  const sentFlags = await Promise.all(
    [...recipientEmails].map((email) =>
      mailManager.sendEmail({to: email, subject, body, tags: ['type:samlCertExpiration']})
    )
  )
  return {samls: expiringSAMLs, emailCount: sentFlags.filter(Boolean).length}
}

export default sendSAMLCertExpirationEmails
