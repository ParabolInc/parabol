export default class PluginRequestError extends Error {
  status: number
  code: string

  constructor(status: number, code: string) {
    super(code)
    this.name = 'PluginRequestError'
    this.status = status
    this.code = code
  }
}
