import {useNavigate} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {Suspense} from 'react'
import {useFragment} from 'react-relay'
import type {OrgIntegrations_organization$key} from '../../../../__generated__/OrgIntegrations_organization.graphql'
import {Loader} from '../../../../utils/relay/renderLoader'
import GitLabProviders from './GitLabProviders'
import MattermostProvider from './MattermostProvider'

type Props = {
  organizationRef: OrgIntegrations_organization$key
  linkedMattermostServerUrl: string | null
}

const OrgIntegrations = (props: Props) => {
  const {organizationRef, linkedMattermostServerUrl} = props
  const organization = useFragment(
    graphql`
      fragment OrgIntegrations_organization on Organization {
        id
        ...GitLabProviders_organization
        ...MattermostProvider_organization
        createdAt
        tier
        viewerOrganizationUser {
          id
          role
        }
        organizationUsers {
          edges {
            node {
              role
            }
          }
        }
      }
    `,
    organizationRef
  )

  const {id: orgId, viewerOrganizationUser, organizationUsers} = organization
  const navigate = useNavigate()
  const isOrgAdmin = viewerOrganizationUser?.role === 'ORG_ADMIN'

  const orgUsers = organizationUsers?.edges.map((edge) => edge.node)
  const isAnyOrgAdmins = orgUsers?.some((user) => user.role === 'ORG_ADMIN')

  return (
    <Suspense fallback={<Loader />}>
      <div className='flex w-full flex-wrap'>
        <div className='w-[768px] max-w-[768px]'>
          <h1>Integration Settings</h1>
          {isOrgAdmin ? (
            <div className='text-base text-fg-primary'>
              Configure organization-level integrations that can be used by teams across your
              organization.
              <br />
              See the team integration tab for team-level connections.
            </div>
          ) : (
            <div className='text-fg-primary'>
              {`Organization-level integrations are managed by `}
              <a
                href='https://www.parabol.co/support/roles-on-parabol'
                className='font-bold text-accent hover:text-sky-600'
                target='_blank'
                rel='noopener'
              >
                Org Admins
              </a>
              {`.`}
              {isAnyOrgAdmins ? (
                <>
                  {` View yours `}
                  <button
                    onClick={() =>
                      navigate({to: '/me/organizations/$orgId/billing', params: {orgId}})
                    }
                    className='cursor-pointer bg-transparent p-0 font-bold text-accent hover:text-sky-600'
                  >
                    here
                  </button>
                  {`.`}
                </>
              ) : null}
            </div>
          )}
          <GitLabProviders organizationRef={organization} />
          <MattermostProvider
            organizationRef={organization}
            linkedServerUrl={linkedMattermostServerUrl}
          />
        </div>
      </div>
    </Suspense>
  )
}

export default OrgIntegrations
