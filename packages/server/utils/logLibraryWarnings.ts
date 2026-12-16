import {Logger} from './Logger'

// These libraries print routine notices with console.warn, which GKE files as ERROR without the request's context
const LIBRARY_WARNING_PREFIXES = [
  // the connection limits Hocuspocus enforces
  'Hocuspocus: ',
  // the MCP SDK's note that a json-mode handler sends no notifications before its result
  "responseMode: 'json'"
]

const isLibraryWarning = (message: string) =>
  LIBRARY_WARNING_PREFIXES.some((prefix) => message.startsWith(prefix))

const logLibraryWarnings = () => {
  const printWarning = console.warn
  let isLogging = false
  console.warn = (...args: unknown[]) => {
    const [message] = args
    if (isLogging || typeof message !== 'string' || !isLibraryWarning(message)) {
      printWarning(...args)
      return
    }
    isLogging = true
    try {
      Logger.warn(message)
    } finally {
      isLogging = false
    }
  }
}

export default logLibraryWarnings
