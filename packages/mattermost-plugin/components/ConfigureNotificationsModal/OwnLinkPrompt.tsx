import {useState} from 'react'
import getLinkTeamErrorMessage from '../../getLinkTeamErrorMessage'
import {useLinkTeam} from '../../hooks/useLinkTeam'

interface Props {
  teamId: string
  teamName: string
}

const OwnLinkPrompt = ({teamId, teamName}: Props) => {
  const [linkTeam, isLinking] = useLinkTeam()
  const [error, setError] = useState<string>()

  const handleLink = async () => {
    setError(undefined)
    try {
      await linkTeam(teamId)
    } catch (linkError) {
      setError(getLinkTeamErrorMessage(linkError))
    }
  }

  return (
    <div className='px-1'>
      <p>
        Someone else on {teamName} linked the team to this channel, so their settings choose what is
        posted here. Link it yourself to choose what you want posted too.
      </p>
      <button className='btn btn-sm btn-primary' disabled={isLinking} onClick={handleLink}>
        Link {teamName}
      </button>
      {error && <div className='error-text pt-2'>{error}</div>}
    </div>
  )
}

export default OwnLinkPrompt
