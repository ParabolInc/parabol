import type {DataLoaderWorker} from '../../graphql/graphql'

interface JiraIssueRef {
  cloudId: string
  issueKey: string
  teamId: string
  userId: string
}

const getJiraIssueUrl = async (dataLoader: DataLoaderWorker, issue: JiraIssueRef) => {
  const {cloudId, issueKey, teamId, userId} = issue
  const cloudName = await dataLoader.get('atlassianCloudName').load({cloudId, teamId, userId})
  return `https://${cloudName}.atlassian.net/browse/${issueKey}`
}

export default getJiraIssueUrl
