const parseMattermostServerUrl = (server: string | null) => {
  if (!server || !URL.canParse(server)) return null
  const url = new URL(server)
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  return url.origin + url.pathname.replace(/\/+$/, '')
}

export default parseMattermostServerUrl
