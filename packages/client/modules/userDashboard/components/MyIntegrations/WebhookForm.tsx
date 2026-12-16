import {type FormEvent, useId, useState} from 'react'
import type {NotifierClientIntegration} from '../../../../integrations/platform/registry'
import {Button} from '../../../../ui/Button/Button'
import {DialogActions} from '../../../../ui/Dialog/DialogActions'
import {DialogTitle} from '../../../../ui/Dialog/DialogTitle'
import {Input} from '../../../../ui/Input/Input'
import type {ChatConnection, ViewerTeam} from './integrationLoginTypes'
import TeamSelect from './TeamSelect'
import useSaveWebhook from './useSaveWebhook'
import validateWebhookUrl from './validateWebhookUrl'

interface Props {
  definition: NotifierClientIntegration
  /** The webhook to change; null to add one */
  connection: ChatConnection | null
  viewerTeams: readonly ViewerTeam[]
  onClose: () => void
}

const WebhookForm = ({definition, connection, viewerTeams, onClose}: Props) => {
  const {service, title} = definition
  const {webhook} = definition.capabilities.notify
  const teams = [...viewerTeams].sort((teamA, teamB) => teamA.name.localeCompare(teamB.name))
  const [teamId, setTeamId] = useState(teams[0]?.id ?? '')
  const [webhookUrl, setWebhookUrl] = useState(connection?.provider?.webhookUrl ?? '')
  const [fieldError, setFieldError] = useState('')
  const [saveWebhook, submitting, saveError] = useSaveWebhook(service)
  const inputId = useId()
  const postsForTeamName = connection
    ? teams.find(({id}) => id === connection.provider?.teamId)?.name
    : teams.length === 1
      ? teams[0]?.name
      : undefined
  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmedUrl = webhookUrl.trim()
    const error = validateWebhookUrl(trimmedUrl) || webhook?.getUrlError?.(trimmedUrl) || ''
    setFieldError(error)
    if (error) return
    const providerId = connection?.provider?.id ?? null
    saveWebhook({webhookUrl: trimmedUrl, teamId, providerId}, onClose)
  }
  const error = fieldError || saveError
  return (
    <form onSubmit={onSubmit}>
      <DialogTitle className='mb-1 pr-8'>
        {connection ? 'Change webhook URL' : `Add a ${title} webhook`}
      </DialogTitle>
      <p className='m-0 text-fg-secondary text-sm leading-5'>
        {postsForTeamName && `It posts for ${postsForTeamName}. `}
        {webhook?.help}
      </p>
      {!connection && teams.length > 1 && (
        <TeamSelect label='Posts for' teams={teams} value={teamId} onChange={setTeamId} />
      )}
      <label htmlFor={inputId} className='mt-4 mb-1.5 block font-semibold text-sm leading-5'>
        Webhook URL
      </label>
      <Input
        id={inputId}
        autoFocus
        value={webhookUrl}
        onChange={(event) => setWebhookUrl(event.target.value)}
        placeholder='https://'
        maxLength={2048}
        aria-invalid={!!error}
        className='h-9 text-base sm:text-sm'
      />
      {error && <p className='m-0 mt-2 text-fg-error text-sm leading-5'>{error}</p>}
      <DialogActions className='mt-4'>
        <Button type='button' variant='outline' size='md' onClick={onClose}>
          Cancel
        </Button>
        <Button type='submit' variant='primary' size='md' disabled={submitting}>
          {connection ? 'Save' : 'Add webhook'}
        </Button>
      </DialogActions>
    </form>
  )
}

export default WebhookForm
