import {useState} from 'react'
import {useDebouncedSearch} from '../../../../hooks/useDebouncedSearch'
import useUpdateIcebreakerResponseMutation from '../../../../mutations/useUpdateIcebreakerResponseMutation'
import IcebreakerGifResultsRoot from './IcebreakerGifResultsRoot'
import IcebreakerPolaroidComposer from './IcebreakerPolaroidComposer'

const MIN_SEARCH_LENGTH = 3

interface Props {
  meetingId: string
  roundId: string
  savedGifUrl: string | null
  savedCaption: string
  onSent: () => void
}

const IcebreakerPicturePicker = ({
  meetingId,
  roundId,
  savedGifUrl,
  savedCaption,
  onSent
}: Props) => {
  const [updateResponse] = useUpdateIcebreakerResponseMutation()
  const [searchWords, setSearchWords] = useState('')
  const {debouncedSearch} = useDebouncedSearch(searchWords.trim(), 400)
  // until the words say something, the grid shows Klipy's popular GIFs
  const query = debouncedSearch.length >= MIN_SEARCH_LENGTH ? debouncedSearch : ''
  const [pickedUrl, setPickedUrl] = useState(savedGifUrl)
  const [isJustPicked, setIsJustPicked] = useState(false)
  const pick = (gifUrl: string | null) => {
    setPickedUrl(gifUrl)
    setIsJustPicked(!!gifUrl)
    updateResponse({variables: {meetingId, roundId, response: {gifUrl}}})
  }
  if (pickedUrl) {
    return (
      <IcebreakerPolaroidComposer
        meetingId={meetingId}
        roundId={roundId}
        gifUrl={pickedUrl}
        savedCaption={savedCaption}
        autoFocus={isJustPicked}
        onRemove={() => pick(null)}
        onSent={onSent}
      />
    )
  }
  return (
    <div className='flex flex-col gap-2'>
      <input
        aria-label='Search Klipy'
        value={searchWords}
        maxLength={100}
        placeholder='Search Klipy'
        onChange={(e) => setSearchWords(e.target.value)}
        className='h-9 rounded-md border border-hairline-field bg-surface-input px-3 text-base text-fg-primary outline-hidden focus:border-accent sm:text-sm'
      />
      <IcebreakerGifResultsRoot searchWords={query} onPick={pick} />
    </div>
  )
}

export default IcebreakerPicturePicker
