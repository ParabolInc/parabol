const toJiraServerIssueUrl = (self: string, issueKey: string) =>
  `${new URL(self).origin}/browse/${issueKey}`

export default toJiraServerIssueUrl
