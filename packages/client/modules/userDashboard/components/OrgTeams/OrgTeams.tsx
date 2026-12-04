import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {OrgTeams_organization$key} from '../../../../__generated__/OrgTeams_organization.graphql'
import AddTeamDialogRoot from '../../../../components/AddTeamDialogRoot'
import {Button} from '../../../../ui/Button/Button'
import {cn} from '../../../../ui/cn'
import {useDialogState} from '../../../../ui/Dialog/useDialogState'
import OrgStructureLevels from './OrgStructureLevels'
import OrgTeamRollup from './OrgTeamRollup'
import OrgTeamsTable from './OrgTeamsTable'

type Props = {
  organizationRef: OrgTeams_organization$key
}

const OrgTeams = (props: Props) => {
  const {organizationRef} = props
  const organization = useFragment(
    graphql`
      fragment OrgTeams_organization on Organization {
        id
        name
        isBillingLeader
        structure {
          id
          name
          values {
            id
            name
            teams {
              id
            }
          }
        }
        teams {
          id
        }
        ...OrgTeamsTable_organization
      }
    `,
    organizationRef
  )

  const {
    open: openAddTeamDialog,
    close: closeAddTeamDialog,
    isOpen: isAddTeamDialogOpened
  } = useDialogState()
  // the dialog loads its data once someone reaches for its button, then stays mounted so it can close smoothly
  const [shouldLoadAddTeamDialog, setShouldLoadAddTeamDialog] = useState(false)
  const loadAddTeamDialog = () => setShouldLoadAddTeamDialog(true)
  const {id: orgId, name, isBillingLeader, structure: levels, teams} = organization
  const hasLevels = levels.length > 0

  return (
    <div className='max-w-[1184px] pb-4'>
      <div className='flex flex-wrap items-start justify-center gap-x-3 gap-y-2 py-1'>
        <div className='min-w-0 flex-[1_1_420px]'>
          <h1 className='font-semibold text-2xl leading-7'>Teams</h1>
          <p className='mt-1 mb-0 max-w-160 text-fg-secondary'>
            Every team in {name}, and where it sits in your structure. Reports roll up by these
            levels.
          </p>
        </div>
        <div className='ml-auto'>
          <Button
            variant='secondary'
            className='w-32 py-2 text-base'
            onPointerEnter={loadAddTeamDialog}
            onFocus={loadAddTeamDialog}
            onClick={() => {
              loadAddTeamDialog()
              openAddTeamDialog()
            }}
          >
            Add team
          </Button>
        </div>
      </div>

      {(isBillingLeader || hasLevels) && (
        <div className='mt-4 mb-5 flex flex-wrap items-start gap-5'>
          {isBillingLeader && (
            <div className='min-w-0 flex-[3_1_560px]'>
              <OrgStructureLevels orgId={orgId} levels={levels} />
            </div>
          )}
          {hasLevels && (
            <div className={cn('min-w-0 flex-[2_1_320px]', !isBillingLeader && 'max-w-xl')}>
              <OrgTeamRollup orgName={name} levels={levels} teamIds={teams.map(({id}) => id)} />
            </div>
          )}
        </div>
      )}
      <OrgTeamsTable organizationRef={organization} />

      {shouldLoadAddTeamDialog && (
        <AddTeamDialogRoot
          isOpen={isAddTeamDialogOpened}
          onTeamAdded={closeAddTeamDialog}
          onClose={closeAddTeamDialog}
          orgId={orgId}
        />
      )}
    </div>
  )
}

export default OrgTeams
