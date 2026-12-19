import type {JSONContent} from '@tiptap/core'
import plural from '../../../../../client/utils/plural'
import type {DataLoaderInstance} from '../../../../dataloader/RootDataLoader'

const makeChoiceItem = (text: string, isTopChoice: boolean): JSONContent => ({
  type: 'listItem',
  content: [
    {
      type: 'paragraph',
      content: [{type: 'text', text, ...(isTopChoice && {marks: [{type: 'bold', attrs: {}}]})}]
    }
  ]
})

export const getPollBlocks = async (
  meetingId: string,
  dataLoader: DataLoaderInstance
): Promise<JSONContent[]> => {
  const polls = await dataLoader.get('pollsByMeetingId').load(meetingId)
  const titledPolls = polls.flatMap(({id, title, deletedAt}) =>
    title && !deletedAt ? [{id, title}] : []
  )
  const pollsWithChoices = await Promise.all(
    titledPolls.map(async ({id, title}) => ({
      title,
      choices: await dataLoader.get('pollOptions').load(id)
    }))
  )
  const shownPolls = pollsWithChoices.filter(({choices}) => choices.length > 0)
  if (shownPolls.length === 0) return []
  return [
    {
      type: 'heading',
      attrs: {level: 2},
      content: [{type: 'text', text: `${shownPolls.length} ${plural(shownPolls.length, 'Poll')}`}]
    },
    ...shownPolls.flatMap(({title, choices}): JSONContent[] => {
      const countedChoices = choices.map(({title: choiceTitle, voteUserIds}) => ({
        choiceTitle,
        voteCount: voteUserIds.length
      }))
      const totalVotes = countedChoices.reduce((sum, {voteCount}) => sum + voteCount, 0)
      const topVoteCount = Math.max(...countedChoices.map(({voteCount}) => voteCount))
      return [
        {type: 'paragraph', content: [{type: 'text', text: title}]},
        {
          type: 'bulletList',
          attrs: {tight: true},
          content: countedChoices.map(({choiceTitle, voteCount}) => {
            const percent = totalVotes === 0 ? 0 : Math.round((voteCount / totalVotes) * 100)
            return makeChoiceItem(
              `${choiceTitle} · ${voteCount} ${plural(voteCount, 'vote')} (${percent}%)`,
              topVoteCount > 0 && voteCount === topVoteCount
            )
          })
        }
      ]
    })
  ]
}
