const nameListFormatter = new Intl.ListFormat('en', {style: 'long', type: 'conjunction'})

const formatNameList = (names: readonly string[]) => nameListFormatter.format(names)

export default formatNameList
