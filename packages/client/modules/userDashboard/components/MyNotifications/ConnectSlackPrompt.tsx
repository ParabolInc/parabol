import {Link} from '@tanstack/react-router'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import useMutationProps from '../../../../hooks/useMutationProps'
import accentTextLinkClassName from '../../../../ui/accentTextLinkClassName'
import {Button} from '../../../../ui/Button/Button'
import SlackClientManager from '../../../../utils/SlackClientManager'

interface Props {
  teamId: string
}

const ConnectSlackPrompt = ({teamId}: Props) => {
  const atmosphere = useAtmosphere()
  const mutationProps = useMutationProps()
  if (!SlackClientManager.isAvailable) {
    return (
      <p className='m-0 text-fg-secondary text-sm leading-5'>
        No chat tool is connected yet. Add a Mattermost or Microsoft Teams webhook in{' '}
        <Link to='/me/integrations' className={accentTextLinkClassName}>
          Integrations
        </Link>
        .
      </p>
    )
  }
  return (
    <div className='flex flex-wrap items-center gap-3 rounded-md border border-hairline p-3 text-sm leading-5'>
      <p className='m-0 min-w-0 flex-1 basis-48 text-fg-secondary'>
        No chat tool is connected yet. Connecting Slack here sets this team’s channel only.
      </p>
      <Button
        variant='outline'
        size='md'
        disabled={mutationProps.submitting}
        onClick={() => SlackClientManager.openOAuth(atmosphere, teamId, mutationProps)}
      >
        Connect Slack
      </Button>
    </div>
  )
}

export default ConnectSlackPrompt
