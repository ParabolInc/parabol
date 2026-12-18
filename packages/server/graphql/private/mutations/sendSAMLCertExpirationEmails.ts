import getMailManager from '../../../email/getMailManager'
import samlCertExpirationEmailCreator from '../../../email/samlCertExpirationEmailCreator'
import getKysely from '../../../postgres/getKysely'
import {Logger} from '../../../utils/Logger'
import type {DataLoaderWorker} from '../../graphql'
import isValid from '../../isValid'
import type {SAMLSource} from '../../public/types/SAML'
import type {MutationResolvers} from '../resolverTypes'
import {getSAMLCertExpiration} from './helpers/getSAMLCertExpiration'

const emailOrgAdminsAndBillingLeaders = async (
  saml: SAMLSource,
  expiresAt: Date,
  dataLoader: DataLoaderWorker
) => {
  const {id: samlId, orgId, domains} = saml
  if (!orgId) {
    Logger.warn('An expiring SAML certificate belongs to no organization', {extras: {samlId}})
    return 0
  }
  try {
    const [organization, recipientUserIds] = await Promise.all([
      dataLoader.get('organizations').loadNonNull(orgId),
      dataLoader.get('billingLeadersIdsByOrgId').load(orgId)
    ])
    const recipients = (await dataLoader.get('users').loadMany(recipientUserIds))
      .filter(isValid)
      .filter(({isRemoved}) => !isRemoved)
    if (recipients.length === 0) {
      Logger.warn('No org admin or billing leader to email about an expiring SAML certificate', {
        extras: {samlId, orgId}
      })
      return 0
    }
    const {subject, body, html} = samlCertExpirationEmailCreator({
      orgId,
      orgName: organization.name,
      samlId,
      domains,
      expiresAt
    })
    const mailManager = await getMailManager()
    const sentFlags = await Promise.all(
      recipients.map(({email}) =>
        mailManager.sendEmail({to: email, subject, body, html, tags: ['type:samlCertExpiration']})
      )
    )
    return sentFlags.filter(Boolean).length
  } catch (error) {
    Logger.error('Could not email the org admins of an expiring SAML certificate', error, {
      extras: {samlId, orgId}
    })
    return 0
  }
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
  const expiringSAMLs = samls.flatMap((saml) => {
    const expiresAt = saml.metadata ? getSAMLCertExpiration(saml.metadata) : null
    return expiresAt && expiresAt > now && expiresAt <= expiresBefore ? [{saml, expiresAt}] : []
  })
  const warnings = await Promise.all(
    expiringSAMLs.map(async ({saml, expiresAt}) => ({
      saml,
      emailCount: await emailOrgAdminsAndBillingLeaders(saml, expiresAt, dataLoader)
    }))
  )
  const sentWarnings = warnings.filter(({emailCount}) => emailCount > 0)
  return {
    samls: sentWarnings.map(({saml}) => saml),
    emailCount: sentWarnings.reduce((total, {emailCount}) => total + emailCount, 0)
  }
}

export default sendSAMLCertExpirationEmails
