import EmailBlock from 'parabol-client/modules/email/components/EmailBlock/EmailBlock'
import EmailFooter from 'parabol-client/modules/email/components/EmailFooter/EmailFooter'
import EmptySpace from 'parabol-client/modules/email/components/EmptySpace/EmptySpace'
import Header from 'parabol-client/modules/email/components/Header/Header'
import Layout from 'parabol-client/modules/email/components/Layout/Layout'
import {
  emailCopyStyle,
  emailLinkStyle,
  emailProductTeamSignature
} from 'parabol-client/modules/email/styles'
import {ContactInfo} from 'parabol-client/types/constEnums'
import {EMAIL_CORS_OPTIONS} from 'parabol-client/types/cors'

const innerMaxWidth = 480

const boldStyle = {fontWeight: 600}

export interface SAMLCertExpirationEmailProps {
  appOrigin: string
  orgName: string
  samlId: string
  domainList: string
  expirationDate: string
  ssoSettingsURL: string
}

const SAMLCertExpirationEmail = (props: SAMLCertExpirationEmailProps) => {
  const {appOrigin, orgName, samlId, domainList, expirationDate, ssoSettingsURL} = props
  const supportLink = (
    <a href={`mailto:${ContactInfo.EMAIL_LOVE}`} style={emailLinkStyle}>
      {ContactInfo.EMAIL_LOVE}
    </a>
  )
  return (
    <Layout maxWidth={544}>
      <EmailBlock innerMaxWidth={innerMaxWidth}>
        <Header appOrigin={appOrigin} corsOptions={EMAIL_CORS_OPTIONS} />
        <p style={emailCopyStyle}>
          {'The certificate your identity provider uses for Parabol single sign-on expires on '}
          <span style={boldStyle}>{expirationDate}</span>
          {'.'}
        </p>
        <p style={emailCopyStyle}>
          {'Organization: '}
          <span style={boldStyle}>{orgName}</span>
          <br />
          {'SSO connection: '}
          <span style={boldStyle}>{samlId}</span>
          {` (${domainList})`}
        </p>
        <p style={emailCopyStyle}>
          {
            'When you renew it, email your identity provider’s new metadata (the XML file or its URL) to '
          }
          {supportLink}
          {
            ' and we’ll update the connection. Once your identity provider signs with the new certificate, your team can’t sign in to Parabol with SSO until we have it.'
          }
        </p>
        <p style={emailCopyStyle}>
          {'If the new metadata has a different URL, an Org Admin can update it on your '}
          <a href={ssoSettingsURL} style={emailLinkStyle}>
            {'SSO settings page'}
          </a>
          {' instead.'}
        </p>
        <p style={emailCopyStyle}>
          {'Get in touch if we can help in any way,'}
          <br />
          {emailProductTeamSignature}
          <br />
          {supportLink}
        </p>
        <EmptySpace height={8} />
      </EmailBlock>
      <EmailBlock hasBackgroundColor innerMaxWidth={innerMaxWidth}>
        <EmailFooter />
      </EmailBlock>
    </Layout>
  )
}

export default SAMLCertExpirationEmail
