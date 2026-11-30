import {Logger} from '../../packages/server/utils/Logger'
import deliverWhatsNewEntries from '../../packages/server/whatsNew/deliverWhatsNewEntries'
import whatsNewEntries from '../../packages/server/whatsNew/whatsNewEntries'

const primeWhatsNew = async () => {
  Logger.log("📣 Prime What's New Started")
  const deliveredCount = await deliverWhatsNewEntries(whatsNewEntries.map(({id}) => id))
  Logger.log(`📣 Prime What's New Complete: ${deliveredCount} entries delivered`)
}

if (require.main === module) {
  primeWhatsNew().catch((e) => Logger.error("📣 Prime What's New Failed", e))
}

export default primeWhatsNew
