const greetings = [
  {
    content: 'Hola',
    language: 'Spanish'
  },
  {
    content: 'Bonjour',
    language: 'French'
  },
  {
    content: 'Guten tag',
    language: 'German'
  },
  {
    content: 'Ciao',
    language: 'Italian'
  },
  {
    content: 'Jambo',
    language: 'Swahili'
  },
  {
    content: 'Oi',
    language: 'Portuguese'
  },
  {
    content: 'Salut',
    language: 'Catalan'
  },
  {
    content: 'Hallo',
    language: 'German'
  },
  {
    content: 'Hej',
    language: 'Swedish'
  },
  {
    content: 'Nǐ hǎo',
    language: 'Chinese'
  },
  {
    content: 'Annyeong',
    language: 'Korean'
  },
  {
    content: 'Shalom',
    language: 'Hebrew'
  },
  {
    content: 'Merhaba',
    language: 'Turkish'
  },
  {
    content: 'Zdravo',
    language: 'Slovenian'
  },
  {
    content: 'Barev',
    language: 'Armenian'
  },
  {
    content: 'Bună',
    language: 'Romanian'
  },
  {
    content: 'Yasou',
    language: 'Greek'
  },
  {
    content: 'Lei Ho',
    language: 'Cantonese'
  },
  {
    content: 'Salaam',
    language: 'Arabic'
  },
  {
    content: 'Kumusta',
    language: 'Filipino'
  },
  {
    content: 'Pryvit',
    language: 'Ukranian'
  },
  {
    content: 'Habari',
    language: 'Swahili'
  },
  {
    content: 'Vanakkam',
    language: 'Tamil'
  },
  {
    content: 'Chào',
    language: 'Vietnamese'
  },
  {
    content: 'Gamardjoba',
    language: 'Georgian'
  },
  {
    content: 'Selam',
    language: 'Amharic'
  },
  {
    content: 'Iska warran',
    language: 'Somalian'
  },
  {
    content: 'Kaixo',
    language: 'Basque'
  },
  {
    content: 'Hei',
    language: 'Finnish'
  }
]

export const makeCheckinGreeting = (meetingCount: number, seedId = '') => {
  const seed = seedId.charCodeAt(0)
  const idx = (seed + meetingCount) % greetings.length
  // Guaranteed not out of bounds
  return greetings[idx]!
}
