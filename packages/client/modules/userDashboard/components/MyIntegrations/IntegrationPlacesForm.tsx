import {useState} from 'react'
import type {MyIntegrations_viewer$data} from '../../../../__generated__/MyIntegrations_viewer.graphql'
import useUpdateIntegrationMutation from '../../../../mutations/useUpdateIntegrationMutation'
import {Button} from '../../../../ui/Button/Button'
import {cn} from '../../../../ui/cn'
import {DialogActions} from '../../../../ui/Dialog/DialogActions'
import {DialogTitle} from '../../../../ui/Dialog/DialogTitle'
import {RadioGroup, RadioGroupItem} from '../../../../ui/RadioGroup/RadioGroup'
import getIntegrationLoginName from './getIntegrationLoginName'
import getIntegrationPlacesNote from './getIntegrationPlacesNote'
import IntegrationPlacesOrganization from './IntegrationPlacesOrganization'
import type {IntegrationLogin} from './integrationLoginTypes'
import {getIntegrationOrgUses} from './integrationOrgUse'

interface Props {
  onClose: () => void
  login: IntegrationLogin
  serviceLogins: readonly IntegrationLogin[]
  serviceTitle: string
  viewer: MyIntegrations_viewer$data
}

const radioLabelClassName = 'flex min-h-8 cursor-pointer items-center gap-2.5'

const IntegrationPlacesForm = ({onClose, login, serviceLogins, serviceTitle, viewer}: Props) => {
  const {organizations, teams} = viewer
  const [updateIntegration, submitting] = useUpdateIntegrationMutation()
  const [isDefault, setIsDefault] = useState(false)
  const [orgUses, setOrgUses] = useState(() => getIntegrationOrgUses(login, organizations))
  const [teamIds, setTeamIds] = useState(() => new Set(login.teams.map(({id}) => id)))
  const otherLogins = serviceLogins.filter(({id}) => id !== login.id)
  const defaultLogin = otherLogins.find((otherLogin) => otherLogin.isDefault)
  const defaultName = defaultLogin && (getIntegrationLoginName(defaultLogin) ?? 'your other login')
  const holderNameByPlaceId = Object.fromEntries(
    otherLogins.flatMap((otherLogin) =>
      [...otherLogin.organizations, ...otherLogin.teams].map(({id}) => [
        id,
        getIntegrationLoginName(otherLogin) ?? 'another login'
      ])
    )
  )
  const toggleTeam = (teamId: string) => {
    const nextTeamIds = new Set(teamIds)
    if (!nextTeamIds.delete(teamId)) nextTeamIds.add(teamId)
    setTeamIds(nextTeamIds)
  }
  const save = () => {
    const places = {
      orgIds: organizations.filter(({id}) => orgUses[id] === 'all').map(({id}) => id),
      teamIds: teams
        .filter(({id, orgId}) => orgUses[orgId] === 'some' && teamIds.has(id))
        .map(({id}) => id)
    }
    updateIntegration(
      {variables: {integrationId: login.id, ...(isDefault ? {isDefault: true} : places)}},
      {onSuccess: onClose}
    )
  }
  return (
    <>
      <DialogTitle className='wrap-anywhere mb-3 pr-8'>
        Where to use {getIntegrationLoginName(login) ?? `this ${serviceTitle} login`}
      </DialogTitle>
      <RadioGroup
        value={isDefault ? 'default' : 'chosen'}
        onValueChange={(value) => setIsDefault(value === 'default')}
        className='gap-0 text-sm'
      >
        <label className={radioLabelClassName}>
          <RadioGroupItem value='default' />
          Everywhere, as the default
        </label>
        <label className={radioLabelClassName}>
          <RadioGroupItem value='chosen' />
          Only where I choose
        </label>
      </RadioGroup>
      <div className={cn('mt-1 ml-[26px] text-sm', isDefault && 'opacity-50')}>
        {organizations.map((organization) => (
          <IntegrationPlacesOrganization
            key={organization.id}
            organization={organization}
            teams={teams.filter(({orgId}) => orgId === organization.id)}
            orgUse={orgUses[organization.id] ?? 'none'}
            onOrgUseChange={(orgUse) => setOrgUses({...orgUses, [organization.id]: orgUse})}
            selectedTeamIds={teamIds}
            onTeamToggle={toggleTeam}
            holderNameByPlaceId={holderNameByPlaceId}
            isDisabled={isDefault}
          />
        ))}
      </div>
      <p className='m-0 mt-3 min-h-10 text-[13px] text-fg-secondary leading-5'>
        {getIntegrationPlacesNote({isDefault, defaultName, serviceTitle})}
      </p>
      <DialogActions className='mt-4'>
        <Button variant='outline' size='md' onClick={onClose}>
          Cancel
        </Button>
        <Button variant='primary' size='md' disabled={submitting} onClick={save}>
          Save
        </Button>
      </DialogActions>
    </>
  )
}

export default IntegrationPlacesForm
