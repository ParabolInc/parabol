import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SignInPanel_viewer$key} from '../../../../__generated__/SignInPanel_viewer.graphql'
import Panel from '../../../../components/Panel/Panel'
import PasswordResetLink from '../../../../components/PasswordResetLink'

const IDENTITY_METHOD_NAMES = [
  {type: 'GOOGLE', name: 'Google'},
  {type: 'MICROSOFT', name: 'Microsoft'},
  {type: 'LOCAL', name: 'your email and password'}
] as const

const methodListFormat = new Intl.ListFormat('en', {type: 'disjunction'})

interface Props {
  viewerRef: SignInPanel_viewer$key
}

const SignInPanel = ({viewerRef}: Props) => {
  const viewer = useFragment(
    graphql`
      fragment SignInPanel_viewer on User {
        ...PasswordResetLink_viewer
        samlIdP
        identities {
          type
        }
      }
    `,
    viewerRef
  )
  const {samlIdP, identities} = viewer
  const identityTypes = identities?.flatMap((identity) => (identity ? [identity.type] : [])) ?? []
  // A domain with single sign-on sends every sign-in through it
  const methodNames = samlIdP
    ? ['your organization’s single sign-on']
    : IDENTITY_METHOD_NAMES.filter(({type}) => identityTypes.includes(type)).map(({name}) => name)
  if (methodNames.length === 0) return null
  const canResetPassword = !samlIdP && identityTypes.includes('LOCAL')
  return (
    <Panel label='Sign In' casing='capitalize'>
      <div className='flex flex-col gap-3 border-hairline border-t p-4'>
        <p className='m-0 text-fg-primary'>{`You sign in with ${methodListFormat.format(methodNames)}.`}</p>
        {canResetPassword && <PasswordResetLink viewerRef={viewer} />}
      </div>
    </Panel>
  )
}

export default SignInPanel
