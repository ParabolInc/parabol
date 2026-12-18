import {PALETTE} from 'parabol-client/styles/paletteV3'
import {ContactInfo} from 'parabol-client/types/constEnums'
import ReactDOMServer from 'react-dom/server'
import makeAppURL from '../../client/utils/makeAppURL'
import appOrigin from '../appOrigin'
import emailTemplate from './emailTemplate'
import SAMLCertExpirationEmail from './SAMLCertExpirationEmail'

interface Props {
  orgId: string
  orgName: string
  samlId: string
  domains: string[]
  expiresAt: Date
}

const samlCertExpirationEmailCreator = (props: Props) => {
  const {orgId, orgName, samlId, domains, expiresAt} = props
  const expirationDate = expiresAt.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  })
  const domainList = domains.map((domain) => `@${domain}`).join(', ')
  const ssoSettingsURL = makeAppURL(appOrigin, `me/organizations/${orgId}/authentication`)
  const bodyContent = ReactDOMServer.renderToStaticMarkup(
    <SAMLCertExpirationEmail
      appOrigin={appOrigin}
      orgName={orgName}
      samlId={samlId}
      domainList={domainList}
      expirationDate={expirationDate}
      ssoSettingsURL={ssoSettingsURL}
    />
  )
  const subject = `Your identity provider’s certificate for ${orgName} expires on ${expirationDate}`
  const previewText = `Your identity provider’s certificate for Parabol single sign-on expires on ${expirationDate}`
  const html = emailTemplate({
    bodyContent,
    title: previewText,
    previewText,
    bgColor: PALETTE.SLATE_200
  })
  const body = `The certificate your identity provider uses for Parabol single sign-on expires on ${expirationDate}.

Organization: ${orgName}
SSO connection: ${samlId} (${domainList})

When you renew it, email your identity provider’s new metadata (the XML file or its URL) to ${ContactInfo.EMAIL_LOVE} and we’ll update the connection. Once your identity provider signs with the new certificate, your team can’t sign in to Parabol with SSO until we have it.

If the new metadata has a different URL, an Org Admin can update it on your SSO settings page instead: ${ssoSettingsURL}

Get in touch if we can help in any way,
The Parabol Product Team
${ContactInfo.EMAIL_LOVE}
`
  return {subject, body, html}
}

export default samlCertExpirationEmailCreator
