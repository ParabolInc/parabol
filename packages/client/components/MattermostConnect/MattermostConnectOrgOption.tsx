import {RadioGroupItem} from '../../ui/RadioGroup/RadioGroup'

interface Props {
  orgId: string
  name: string
  pinnedServerUrl: string | null
  serverUrl: string
}

const MattermostConnectOrgOption = (props: Props) => {
  const {orgId, name, pinnedServerUrl, serverUrl} = props
  const isPinnedHere = pinnedServerUrl === serverUrl
  const status = isPinnedHere
    ? 'Already connected to this server'
    : pinnedServerUrl
      ? `Connected to ${pinnedServerUrl}`
      : 'Not connected to Mattermost'
  return (
    <label className='flex cursor-pointer items-start gap-3 has-[button:disabled]:cursor-not-allowed'>
      <RadioGroupItem value={orgId} disabled={isPinnedHere} className='mt-1 shrink-0' />
      <span className='flex min-w-0 flex-col'>
        <span className='wrap-anywhere font-semibold text-fg-primary'>{name}</span>
        <span className='wrap-anywhere text-fg-secondary'>{status}</span>
      </span>
    </label>
  )
}

export default MattermostConnectOrgOption
