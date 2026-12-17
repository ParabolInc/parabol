interface Props {
  serverUrl: string
}

const MattermostConnectServerIntro = (props: Props) => {
  const {serverUrl} = props
  return (
    <div className='flex flex-col gap-2'>
      <p className='m-0'>Parabol will send meeting updates to channels on this server:</p>
      <p className='wrap-anywhere m-0 rounded-md bg-surface-well px-3 py-2 font-semibold'>
        {serverUrl}
      </p>
      <p className='m-0 text-fg-secondary'>
        Only continue if you opened this page from your own Mattermost server’s System Console.
      </p>
    </div>
  )
}

export default MattermostConnectServerIntro
