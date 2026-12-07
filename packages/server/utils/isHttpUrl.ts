// canParse allows https:example.com, but a browser can open that as a path on the current site
const isHttpUrl = (value: string) => /^\s*https?:\/\//i.test(value) && URL.canParse(value)

export default isHttpUrl
