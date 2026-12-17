const toMattermostServerUrl = (url: string) => {
  const {origin, pathname} = new URL(url)
  return origin + pathname.replace(/\/+$/, '')
}

export default toMattermostServerUrl
