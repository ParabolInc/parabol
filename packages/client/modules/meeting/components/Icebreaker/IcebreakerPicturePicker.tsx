import {useState} from 'react'
import {useDebouncedSearch} from '../../../../hooks/useDebouncedSearch'
import useUpdateIcebreakerResponseMutation from '../../../../mutations/useUpdateIcebreakerResponseMutation'
import type {PickedGif} from './IcebreakerGifResults'
import IcebreakerGifResultsRoot from './IcebreakerGifResultsRoot'
import IcebreakerPolaroidComposer from './IcebreakerPolaroidComposer'
import type {IcebreakerTurnGif} from './IcebreakerTurn'

const MIN_SEARCH_LENGTH = 3

interface Props {
  meetingId: string
  savedGif: IcebreakerTurnGif | null
  savedCaption: string
  onSent: () => void
}

const IcebreakerPicturePicker = ({meetingId, savedGif, savedCaption, onSent}: Props) => {
  const [updateResponse] = useUpdateIcebreakerResponseMutation()
  const [searchWords, setSearchWords] = useState('')
  const {debouncedSearch} = useDebouncedSearch(searchWords.trim(), 400)
  // until the words say something, the grid shows Klipy's popular GIFs
  const query = debouncedSearch.length >= MIN_SEARCH_LENGTH ? debouncedSearch : ''
  const [pickedGif, setPickedGif] = useState(savedGif)
  const [isJustPicked, setIsJustPicked] = useState(false)
  const pick = (gif: PickedGif) => {
    const gifWithSearch = {...gif, search: query}
    setPickedGif(gifWithSearch)
    setIsJustPicked(true)
    updateResponse({variables: {meetingId, response: {gif: gifWithSearch}}})
  }
  const remove = () => {
    setPickedGif(null)
    updateResponse({variables: {meetingId, response: {gif: null}}})
  }
  if (pickedGif) {
    return (
      <IcebreakerPolaroidComposer
        meetingId={meetingId}
        gif={pickedGif}
        savedCaption={savedCaption}
        autoFocus={isJustPicked}
        onRemove={remove}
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
