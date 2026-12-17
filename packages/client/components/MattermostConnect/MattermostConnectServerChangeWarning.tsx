import {Warning} from '../../ui/icons'

interface Props {
  orgName: string
  pinnedServerUrl: string
}

const MattermostConnectServerChangeWarning = (props: Props) => {
  const {orgName, pinnedServerUrl} = props
  return (
    <div
      role='alert'
      className='flex gap-3 rounded-md border border-callout-warning-edge bg-callout-warning-fill px-4 py-3'
    >
      <Warning className='text-callout-warning-icon text-xl' />
      <div className='wrap-anywhere flex min-w-0 flex-col gap-1'>
        <p className='m-0 font-semibold'>This removes {orgName}’s linked channels</p>
        <p className='m-0'>
          {orgName} is connected to {pinnedServerUrl}. Moving it to this server unlinks every
          Mattermost channel its teams linked, and they’ll have to link them again from the new
          server.
        </p>
      </div>
    </div>
  )
}

export default MattermostConnectServerChangeWarning
