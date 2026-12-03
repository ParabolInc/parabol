import {GraphQLError} from 'graphql'
import type {SearchMatchScore, SearchTypeEnum} from '../resolverTypes'
import type {ReqResolvers} from './ReqResolvers'

export type SearchResultEdgeSource = {
  nodeTypeName: SearchTypeEnum
  nodeId: string | number
  score: SearchMatchScore
  snippets: string[]
}

const SearchResultEdge: ReqResolvers<'SearchResultEdge'> = {
  node: async ({nodeTypeName, nodeId}, _args, {dataLoader}) => {
    if (nodeTypeName === 'page') {
      const pageData = await dataLoader.get('pages').loadNonNull(nodeId as number)
      return {
        ...pageData,
        __typename: 'Page'
      }
    }

    if (nodeTypeName === 'retrospectiveDiscussionTopic') {
      // Assuming 'Discussion' is the name of the type in your schema/generated types
      const discussionData = await dataLoader.get('discussions').loadNonNull(nodeId as string)
      return {
        ...discussionData,
        __typename: 'Discussion'
      }
    }

    if (nodeTypeName === 'meetingTemplate') {
      const templateData = await dataLoader.get('meetingTemplates').loadNonNull(nodeId as string)
      const {type} = templateData
      const meetingTypeToTemplateType = {
        action: 'FixedActivity',
        poker: 'PokerTemplate',
        retrospective: 'PromptTemplate',
        teamPrompt: 'PromptTemplate',
        teamHealth: 'TeamHealthTemplate'
      } as const
      return {
        ...templateData,
        __typename: meetingTypeToTemplateType[type]
      }
    }

    if (nodeTypeName === 'organization') {
      const organization = await dataLoader.get('organizations').loadNonNull(nodeId as string)
      return {
        ...organization,
        __typename: 'Organization'
      }
    }

    throw new GraphQLError(`Invalid nodeTypeName: ${nodeTypeName}`, {
      extensions: {code: 'INTERNAL_SERVER_ERROR'}
    })
  }
}

export default SearchResultEdge
