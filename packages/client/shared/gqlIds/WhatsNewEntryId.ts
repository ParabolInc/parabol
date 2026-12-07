const PREFIX = 'WhatsNew:'

const WhatsNewEntryId = {
  join: (slug: string) => `${PREFIX}${slug}`,
  split: (id: string) => {
    if (!id.startsWith(PREFIX)) return null
    return id.slice(PREFIX.length) || null
  }
}

export default WhatsNewEntryId
