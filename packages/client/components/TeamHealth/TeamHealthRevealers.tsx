import useAtmosphere from '../../hooks/useAtmosphere'
import formatNameList from '../../utils/formatNameList'

interface Props {
  revealers: ReadonlyArray<{userId: string; preferredName: string}>
}

// always shown before the reveal, so nobody is left waiting without knowing who to ask
const TeamHealthRevealers = (props: Props) => {
  const {revealers} = props
  const {viewerId} = useAtmosphere()
  if (revealers.length === 0) return null
  const otherNames = revealers
    .filter(({userId}) => userId !== viewerId)
    .map(({preferredName}) => preferredName)
  const isViewerRevealer = otherNames.length < revealers.length
  const who =
    otherNames.length === 0
      ? 'Only you'
      : formatNameList(isViewerRevealer ? ['You', ...otherNames] : otherNames, 'disjunction')
  return <p className='m-0 mt-4 text-fg-secondary'>{`${who} can reveal the results.`}</p>
}

export default TeamHealthRevealers
