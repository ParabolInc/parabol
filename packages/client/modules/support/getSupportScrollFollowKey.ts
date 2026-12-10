const getSupportScrollFollowKey = (
  messages: readonly {id: string}[],
  typingAuthors: readonly {name: string}[]
) => [messages.at(-1)?.id ?? '', ...typingAuthors.map(({name}) => name)].join('\n')

export default getSupportScrollFollowKey
