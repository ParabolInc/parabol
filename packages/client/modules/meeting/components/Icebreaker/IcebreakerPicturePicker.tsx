import {useState} from 'react'
import {useDebouncedSearch} from '../../../../hooks/useDebouncedSearch'
import useUpdateCheckInResponseMutation from '../../../../mutations/useUpdateCheckInResponseMutation'
import {Close} from '../../../../ui/icons'
import type {CheckInTurnGif} from './CheckInTurn'
import IcebreakerBubbleComposer from './IcebreakerBubbleComposer'
import IcebreakerGif from './IcebreakerGif'
import type {PickedGif} from './IcebreakerGifResults'
import IcebreakerGifResultsRoot from './IcebreakerGifResultsRoot'

const MIN_SEARCH_LENGTH = 3

interface Props {
  meetingId: string
  savedGif: CheckInTurnGif | null
  savedCaption: string
  picture: string
  preferredName: string
  sentNote: string
  onSent: () => void
}

const IcebreakerPicturePicker = (props: Props) => {
  const {meetingId, savedGif, savedCaption, picture, preferredName, sentNote, onSent} = props
  const [updateResponse] = useUpdateCheckInResponseMutation()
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
      <div className='flex flex-col gap-2'>
        <div className='relative self-center'>
          <IcebreakerGif gif={pickedGif} alt='Your picture' size='panel' />
          <button
            type='button'
            aria-label='Remove this picture'
            onClick={remove}
            className='absolute top-1.5 right-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border-0 bg-slate-900/70 p-0 text-white hover:bg-slate-900/85'
          >
            <Close className='text-lg' />
          </button>
        </div>
        <IcebreakerBubbleComposer
          meetingId={meetingId}
          savedWords={savedCaption}
          picture={picture}
          preferredName={preferredName}
          placeholder='Add your own caption'
          maxLength={500}
          sentNote={sentNote}
          autoFocus={isJustPicked}
          onSent={onSent}
        />
      </div>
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
