export type IcebreakerCardKind = 'question' | 'picture' | 'spectrum'

export type SpectrumPicture =
  | 'recharge'
  | 'decisions'
  | 'focus'
  | 'battery'
  | 'stuck'
  | 'feedback'
  | 'trip'
  | 'learning'
  | 'desk'
  | 'weather'
  | 'bestWork'
  | 'noise'
  | 'food'
  | 'replies'
  | 'surprises'
  | 'beachOrMountains'
  | 'weekend'
  | 'pressure'

export interface SpectrumEnd {
  label: string
  /** Says what the end means, so nobody has to guess whether "boiling" is about weather or temper */
  description: string
}

export interface IcebreakerCard {
  id: string
  kind: IcebreakerCardKind
  text: string
  /** Earlier wordings that past meetings saved, so those meetings count as plays of this card */
  legacyTexts?: readonly string[]
  spectrum?: {picture: SpectrumPicture; ends: readonly [SpectrumEnd, SpectrumEnd]}
}

/** Card ids are permanent: a team's history is stored by id, so never renumber or reuse one */
export const ICEBREAKER_DECK: readonly IcebreakerCard[] = [
  {id: 'q002', kind: 'question', text: 'What’s something you’re looking forward to, and why?'},
  {id: 'q003', kind: 'question', text: 'What’s something you’re worried about?'},
  {
    id: 'q004',
    kind: 'question',
    text: 'What’s something new or interesting you’ve learned recently?'
  },
  {id: 'q005', kind: 'question', text: 'What animal best represents you today, and why?'},
  {id: 'q006', kind: 'question', text: 'What’s the weirdest thing in your fridge right now?'},
  {id: 'q007', kind: 'question', text: 'What was your favorite recent meal, and why?'},
  {
    id: 'q008',
    kind: 'question',
    text: 'If you could have one superpower today, what would it be, and for what purpose?'
  },
  {id: 'q009', kind: 'question', text: 'What are you grateful for today, and why?'},
  {id: 'q010', kind: 'question', text: 'What would you do if you had an extra day off tomorrow?'},
  {
    id: 'q011',
    kind: 'question',
    text: 'If you could invite anyone to dinner tonight, who would it be and what would you eat?'
  },
  {id: 'q012', kind: 'question', text: 'What was the last song you listened to, and where?'},
  {id: 'q013', kind: 'question', text: 'What’s your favorite recent accomplishment, and why?'},
  {
    id: 'q014',
    kind: 'question',
    text: 'If you could get advice from anyone in the world today, whom would you ask, and what would you ask them?',
    legacyTexts: [
      'If you could get advice from anyone in the world today, whom would you ask, and what?'
    ]
  },
  {
    id: 'q015',
    kind: 'question',
    text: 'If you had an expert personal assistant today, what would you have them do?'
  },
  {
    id: 'q016',
    kind: 'question',
    text: 'What’s something about the next teammate that you appreciate?'
  },
  {id: 'q017', kind: 'question', text: 'Show us something in your space that you really like!'},
  {id: 'q018', kind: 'question', text: 'What’s got your attention today, and why?'},
  {
    id: 'q019',
    kind: 'question',
    text: 'What was your favorite recent book or article, and what did it inspire?'
  },
  {id: 'q020', kind: 'question', text: 'What emoji best represents you today, and why?'},
  {
    id: 'q021',
    kind: 'question',
    text: 'What’s the most important thing to remember daily that you haven’t been able to?'
  },
  {id: 'q022', kind: 'question', text: 'What help could you most use that you haven’t asked for?'},
  {id: 'q023', kind: 'question', text: 'What is your one piece of advice to everyone here?'},
  {id: 'q024', kind: 'question', text: 'Who was the last person you felt inspired by?'},
  {id: 'q025', kind: 'question', text: 'What simple thing still blows your mind?'},
  {
    id: 'q026',
    kind: 'question',
    text: 'What sparked your curiosity in whatever you’re most curious about now?'
  },
  {
    id: 'q027',
    kind: 'question',
    text: 'If you could know the absolute and total truth to one question, what question would you ask?'
  },
  {
    id: 'q028',
    kind: 'question',
    text: 'Which question can you ask to find out the most about a person?'
  },
  {id: 'q029', kind: 'question', text: 'What color best describes your personality today?'},
  {
    id: 'q030',
    kind: 'question',
    text: 'What’s something new you’ve learned about yourself in the last three months?'
  },
  {id: 'q031', kind: 'question', text: 'Have you been pleasantly surprised by anything recently?'},
  {
    id: 'q032',
    kind: 'question',
    text: 'If you did not have to sleep, how would you spend the extra 8 hours?'
  },
  {
    id: 'q033',
    kind: 'question',
    text: 'What thing from nature, excluding animals, best describes you today?'
  },
  {id: 'q035', kind: 'question', text: 'What question do you wish people would ask you?'},
  {
    id: 'q036',
    kind: 'question',
    text: 'If you could be one other person, who would that person be and why?'
  },
  {
    id: 'q038',
    kind: 'question',
    text: 'If you could safely eat any inedible object, what would it be?'
  },
  {id: 'q039', kind: 'question', text: 'What are you reading right now?'},
  {
    id: 'q040',
    kind: 'question',
    text: 'If you could pick up a new skill in an instant what would it be?'
  },
  {
    id: 'q041',
    kind: 'question',
    text: 'Is there any topic lately that you would like to be mentored on?'
  },
  {
    id: 'q043',
    kind: 'question',
    text: 'What’s one project that you could stop doing to give yourself more focus?'
  },
  {id: 'q044', kind: 'question', text: 'When you’re feeling stressed, how do you deal with it?'},
  {
    id: 'q045',
    kind: 'question',
    text: 'How would you describe your communication style in 3 words?'
  },
  {
    id: 'q046',
    kind: 'question',
    text: 'What criteria helps you decide whether to say “no” to something or commit to it?'
  },
  {id: 'q047', kind: 'question', text: 'What are you excited about this week? What worries you?'},
  {
    id: 'q048',
    kind: 'question',
    text: 'What’s one rule your parents or guardians enforced when you were a kid?'
  },
  {
    id: 'q049',
    kind: 'question',
    text: 'Do you have any routines you use to improve your energy and focus?'
  },
  {id: 'q050', kind: 'question', text: 'How do you recognize when you’re stressed?'},
  {id: 'q051', kind: 'question', text: 'Who has made a positive difference in your life recently?'},
  {id: 'q052', kind: 'question', text: 'What was the last thing you fell in love with?'},
  {
    id: 'q053',
    kind: 'question',
    text: 'What thing or experience exceeded your expectations recently?'
  },
  {id: 'q054', kind: 'question', text: 'When was the last time you felt unbounded optimism?'},
  {id: 'q055', kind: 'question', text: 'Do you have any non-work goals right now? What are they?'},
  {id: 'q056', kind: 'question', text: 'What’s one country you would love to visit and why?'},
  {id: 'q057', kind: 'question', text: 'What’s the most useful thing you own?'},
  {id: 'q058', kind: 'question', text: 'What’s something you couldn’t live without?'},
  {
    id: 'q059',
    kind: 'question',
    text: 'If you had to sing karaoke right now, which song would you pick?'
  },
  {id: 'q060', kind: 'question', text: 'What drink best describes you today?'},
  {id: 'q061', kind: 'question', text: 'What’s one thing many people hate, but you love?'},
  {
    id: 'q062',
    kind: 'question',
    text: 'What was the first thing you thought about when waking up today?'
  },
  {id: 'q063', kind: 'question', text: 'What’s the last thing you completed that you’re proud of?'},
  {
    id: 'q064',
    kind: 'question',
    text: 'What’s something in your workspace that cheers you up during the day?'
  },
  {id: 'q065', kind: 'question', text: 'What’s something that made you smile recently?'},
  {id: 'q066', kind: 'question', text: 'What’s one of your favorite recent memories?'},
  {id: 'q067', kind: 'question', text: 'What’s one thing that brings you energy and joy?'},
  {id: 'q068', kind: 'question', text: 'What are you nostalgic about recently?'},
  {id: 'q070', kind: 'question', text: 'What fictional world or place would you like to visit?'},
  {
    id: 'q071',
    kind: 'question',
    text: 'If you could have an animal sidekick, what animal would it be? Why?'
  },
  {id: 'q072', kind: 'question', text: 'What is one thing we would never guess about you?'},
  {
    id: 'q073',
    kind: 'question',
    text: 'What current fact about your life would most impress your five-year-old self?'
  },
  {id: 'q074', kind: 'question', text: 'What fruit or vegetable represents your mood today?'},
  {id: 'q075', kind: 'question', text: 'What’s something you are craving right now?'},
  {id: 'q078', kind: 'question', text: 'What were you most passionate about as a kid?'},
  {
    id: 'q079',
    kind: 'question',
    text: 'If you were a takeaway food, what would sum up your day and why?'
  },
  {
    id: 'q080',
    kind: 'question',
    text: 'What looks easy peasy lemon squeezy but is actually difficult difficult lemon difficult?'
  },
  {
    id: 'q081',
    kind: 'question',
    text: 'What’s something from your childhood that you still love today?'
  },
  {
    id: 'q082',
    kind: 'question',
    text: 'What healthy food tastes just as good to you as unhealthy food?'
  },
  {
    id: 'q084',
    kind: 'question',
    text: 'What’s a small act of kindness you were once shown, that you’ll never forget?'
  },
  {
    id: 'q085',
    kind: 'question',
    text: 'What’s a movie you always recommend to people? Why do you love it?'
  },
  {
    id: 'q086',
    kind: 'question',
    text: 'What’s normal where you live, but might seem weird to the rest of the world?'
  },
  {id: 'q087', kind: 'question', text: 'What do you value most in a friendship?'},
  {id: 'q088', kind: 'question', text: 'What’s something that you’ve never learned to do?'},
  {id: 'q089', kind: 'question', text: 'Where do you feel most at home?'},
  {id: 'q090', kind: 'question', text: 'What small thing would improve your day today?'},
  {
    id: 'q091',
    kind: 'question',
    text: 'If you could go back in time 10,000 years ago and make a cave painting to confuse everyone in the future, what would you draw?'
  },
  {id: 'q092', kind: 'question', text: 'What do you enjoy most about what you spend your time on?'},
  {
    id: 'q093',
    kind: 'question',
    text: 'What’s one thing you want to do in life, but don’t know where to start?'
  },
  {id: 'q094', kind: 'question', text: 'What’s your favorite thing about the place you live?'},
  {id: 'q095', kind: 'question', text: 'What’s something that puts you in a state of flow?'},
  {
    id: 'q096',
    kind: 'question',
    text: 'If you could go back in time and make little changes to your childhood, what is one thing you’d learn so you could be an expert at it today?'
  },
  {
    id: 'q097',
    kind: 'question',
    text: 'A genie appears and grants you a wish for someone else in the world. Who and what do you make a wish for?'
  },
  {
    id: 'q098',
    kind: 'question',
    text: 'If you could instantly know any other language, which would it be and why?',
    legacyTexts: [
      'If you could be fluent in another language instantly, which would you choose, and why?'
    ]
  },
  {
    id: 'q099',
    kind: 'question',
    text: 'What’s the best phrase or piece of slang people in your hometown use?'
  },
  {id: 'q100', kind: 'question', text: 'What’s something you wish you’d learned earlier in life?'},
  {id: 'q101', kind: 'question', text: 'What’s an unusual skill you’d love to master?'},
  {
    id: 'q102',
    kind: 'question',
    text: 'If you were going to be frozen tomorrow for a one-way 1000-year interstellar voyage, what would you most want to communicate (and to whom) before you leave?'
  },
  {
    id: 'q103',
    kind: 'question',
    text: 'If you had to eat only one dish for the rest of time, what would it be?'
  },
  {id: 'q105', kind: 'question', text: 'What’s the best piece of advice you’ve ever been given?'},
  {id: 'q106', kind: 'question', text: 'What’s the most useful item you’ve purchased this year?'},
  {
    id: 'q107',
    kind: 'question',
    text: 'If you could describe your life as a movie, what genre would it be?'
  },
  {
    id: 'q108',
    kind: 'question',
    text: 'If you were coming out onto a stage, what would your entrance song be?'
  },
  {
    id: 'q109',
    kind: 'question',
    text: 'What was your least favorite food as a child? Why did you dislike it?'
  },
  {
    id: 'q110',
    kind: 'question',
    text: 'If you were setting off to Mars and could take only one luxury item with you, what would it be?'
  },
  {
    id: 'q111',
    kind: 'question',
    text: 'If you had to give a lecture on one thing, what would it be?'
  },
  {
    id: 'q112',
    kind: 'question',
    text: 'If you could become a supernatural creature at night, what would it be, and why?'
  },
  {
    id: 'q113',
    kind: 'question',
    text: 'If you could bring back a fashion trend, what would it be, and why?'
  },
  {
    id: 'q114',
    kind: 'question',
    text: 'What season best describes you? Winter, Spring, Summer or Autumn?'
  },
  {
    id: 'q115',
    kind: 'question',
    text: 'If you could have an unlimited supply of one food or drink, what would it be?'
  },
  {
    id: 'q116',
    kind: 'question',
    text: 'You’re cooking for the whole team, what is your signature dish?'
  },
  {
    id: 'q117',
    kind: 'question',
    text: 'If you could live in another historical period, would you? If so, which one?'
  },
  {id: 'q118', kind: 'question', text: 'As a child, what did you want to be when you grew up?'},
  {
    id: 'q119',
    kind: 'question',
    text: 'What’s the best book you’ve ever read? Why was it so memorable?'
  },
  {
    id: 'q120',
    kind: 'question',
    text: 'If you had a time machine, would you go back in time to meet your ancestors, or forward in time to meet your descendents?'
  },
  {
    id: 'q121',
    kind: 'question',
    text: 'If you could live with any fictional character, who would you choose?'
  },
  {
    id: 'q122',
    kind: 'question',
    text: 'If you were reincarnated as an animal what would you choose and why?'
  },
  {
    id: 'q123',
    kind: 'question',
    text: 'Which bucket list item do you most want to check off this year?'
  },
  {
    id: 'q124',
    kind: 'question',
    text: 'What’s the worst piece of advice you’ve ever been given? And why was it so bad?'
  },
  {
    id: 'q125',
    kind: 'question',
    text: 'If you could teleport anywhere in the world, where would you go right now?'
  },
  {
    id: 'q126',
    kind: 'question',
    text: 'Which fictional character would you want by your side during a zombie apocalypse?'
  },
  {id: 'q127', kind: 'question', text: 'What’s one thing you wish could be automated in your job?'},
  {id: 'q128', kind: 'question', text: 'What’s an unusual tradition you or your family have?'},
  {
    id: 'q129',
    kind: 'question',
    text: 'Name a TV show you think is under-rated. Describe it in a sentence.'
  },
  {id: 'q130', kind: 'question', text: 'What was your first ever job?'},
  {id: 'q131', kind: 'question', text: 'What’s one thing you are unbeatable at?'},
  {id: 'q133', kind: 'question', text: 'What is your favorite smell and why?'},
  {
    id: 'q134',
    kind: 'question',
    text: 'What’s one thing you’ve been procrastinating on and can’t finish?'
  },
  {id: 'q135', kind: 'question', text: 'What was your favorite class in school? Why?'},
  {
    id: 'q136',
    kind: 'question',
    text: 'If you could keep only one part of your morning routine, what would it be?'
  },
  {
    id: 'q137',
    kind: 'question',
    text: 'Do you work better with or without music? What are you listening to while you work?'
  },
  {
    id: 'q138',
    kind: 'question',
    text: 'Have you ever experienced a culture shock? Where was it and what happened?'
  },
  {
    id: 'q139',
    kind: 'question',
    text: 'If you had unlimited time and resources, how would you spend your days?'
  },
  {id: 'q140', kind: 'question', text: 'What’s the last book you quit reading, and why?'},
  {id: 'q141', kind: 'question', text: 'Have you learned any useful productivity hacks recently?'},
  {
    id: 'q142',
    kind: 'question',
    text: 'If your home was packed full of golf balls how would you remove them?'
  },
  {
    id: 'q143',
    kind: 'question',
    text: 'Do you have a favorite mug? Let us see it and tell us why you love it!'
  },
  {
    id: 'q144',
    kind: 'question',
    text: 'What’s one productivity tool you couldn’t live without, and what makes it indispensable?'
  },
  {id: 'q145', kind: 'question', text: 'How do you get motivated for difficult tasks?'},
  {
    id: 'q146',
    kind: 'question',
    text: 'Look around and assess how satisfied you are with your physical workspace. What’s one thing you love about it? What would you improve?'
  },
  {
    id: 'q147',
    kind: 'question',
    text: 'Name a healthy food you enjoy and an unhealthy food that you find hard to resist.'
  },
  {
    id: 'q148',
    kind: 'question',
    text: 'What’s an adventurous thing you’ve done recently?',
    legacyTexts: ['What’s an adventurous thing you’ve done?']
  },
  {id: 'q150', kind: 'question', text: 'What age do you wish you could be permanently?'},
  {
    id: 'q151',
    kind: 'question',
    text: 'What’s a guilty pleasure you love to indulge from time to time?'
  },
  {id: 'q152', kind: 'question', text: 'Where did you grow up and what was it like?'},
  {
    id: 'q153',
    kind: 'question',
    text: 'What are some strategies that you’ve found to be helpful in your recent work?'
  },
  {
    id: 'q154',
    kind: 'question',
    text: 'What’s something on your desk, a nearby wall, or out the window that cheers you up during the day?'
  },
  {
    id: 'q155',
    kind: 'question',
    text: 'What boundaries have you set to ensure that you unplug from work?'
  },
  {
    id: 'q156',
    kind: 'question',
    text: 'If you were forced to watch reruns of a favorite show, which would you choose?'
  },
  {
    id: 'q157',
    kind: 'question',
    text: 'Would you rather spend a three-week trip visiting multiple interesting destinations or one interesting destination?'
  },
  {
    id: 'q158',
    kind: 'question',
    text: 'What’s one of the biggest risks you’ve taken in your career? How do you feel about having taken it?'
  },
  {id: 'q159', kind: 'question', text: 'What was your favorite breakfast as a kid?'},
  {id: 'q160', kind: 'question', text: 'What’s something you rebelled against as a kid?'},
  {id: 'q161', kind: 'question', text: 'What were some of your favorite activities as a kid?'},
  {
    id: 'q162',
    kind: 'question',
    text: 'What’s a food, smell, or sound that you associate with where you grew up?'
  },
  {
    id: 'q163',
    kind: 'question',
    text: 'What’s a landmark, popular destination, or local hangout spot that you either frequented or avoided when you were growing up?'
  },
  {
    id: 'q164',
    kind: 'question',
    text: 'Would you rather receive a shoutout from the CEO at a company all-hands meeting or a private word of thanks from them?'
  },
  {
    id: 'q165',
    kind: 'question',
    text: 'Would you rather someone took a boring task off your to-do list or invited you to participate in a project of great interest?'
  },
  {
    id: 'q166',
    kind: 'question',
    text: 'You can grow the tail of any animal or mythical creature. Which do you choose?'
  },
  {
    id: 'q167',
    kind: 'question',
    text: 'What’s a time when someone did something you appreciated (at work or in another context), but you didn’t let them know? What held you back?'
  },
  {
    id: 'q168',
    kind: 'question',
    text: 'Would you rather take a cold shower every day or always sleep an hour less than you need?'
  },
  {
    id: 'q170',
    kind: 'question',
    text: 'Would you rather speak all languages or be able to communicate with animals?'
  },
  {
    id: 'q172',
    kind: 'question',
    text: 'Do you have any mentors or people you look up to? Tell us about one of them.'
  },
  {
    id: 'q173',
    kind: 'question',
    text: 'What would you do if you came home and found a penguin in your freezer?'
  },
  {
    id: 'q174',
    kind: 'question',
    text: 'You’ve been teleported to the middle ages. How do you make a living there?'
  },
  {
    id: 'q175',
    kind: 'question',
    text: 'If you had a magic button on your desk to bring you whatever you wanted instantly, what would it summon?'
  },
  {
    id: 'q177',
    kind: 'question',
    text: 'What was the last thing you did that gave you child-like joy?'
  },
  {id: 'q178', kind: 'question', text: 'What’s a book you would like to live in?'},
  {id: 'q179', kind: 'question', text: 'What’s the last thing you did for the first time?'},
  {id: 'q180', kind: 'question', text: 'What’s one activity that grants you pure escapism?'},
  {
    id: 'q181',
    kind: 'question',
    text: 'You’re on a desert island and can bring one luxury with you – what is it?'
  },
  {id: 'q182', kind: 'question', text: 'What’s one characteristic you admire in others and why?'},
  {
    id: 'q183',
    kind: 'question',
    text: 'What’s an organization or private company you admire and why?'
  },
  {id: 'q184', kind: 'question', text: 'What was the first concert or gig you ever attended?'},
  {id: 'q185', kind: 'question', text: 'What does friendship mean to you?'},
  {
    id: 'q186',
    kind: 'question',
    text: 'What’s one possession or tool that enhances your daily life?'
  },
  {id: 'q187', kind: 'question', text: 'What smell or image triggers nostalgia for you?'},
  {id: 'q188', kind: 'question', text: 'How do you like to sit in a chair?'},
  {
    id: 'q190',
    kind: 'question',
    text: 'What’s a hobby or side project you’ve been meaning to take up?'
  },
  {id: 'q191', kind: 'question', text: 'What ice cream flavour sums up your personality today?'},
  {
    id: 'q192',
    kind: 'question',
    text: 'What’s one thing your parents or guardians always nagged you about?'
  },
  {id: 'q193', kind: 'question', text: 'What’s something you do to relieve anger or stress?'},
  {
    id: 'q194',
    kind: 'question',
    text: 'What’s a sauce, condiment or dressing you couldn’t live without?'
  },
  {id: 'q195', kind: 'question', text: 'What are you doing when you feel most alive?'},
  {
    id: 'q196',
    kind: 'question',
    text: 'Tell us about a stranger you still remember. What made them memorable?'
  },
  {id: 'q197', kind: 'question', text: 'What’s one thing you wish you’d been taught in school?'},
  {
    id: 'q198',
    kind: 'question',
    text: 'You’ve been granted a one-way ticket to another country of your choice. Where are you going?'
  },
  {id: 'q199', kind: 'question', text: 'What does it feel like to be you right now?'},
  {id: 'q200', kind: 'question', text: 'How have you changed in the last year?'},
  {
    id: 'q201',
    kind: 'question',
    text: 'What’s a food that reminds you of childhood?',
    legacyTexts: ['What’s a food that always reminds you of childhood?']
  },
  {id: 'q202', kind: 'question', text: 'What’s something our team is good at?'},
  {id: 'q203', kind: 'question', text: 'What’s something you’ve drawn inspiration from recently?'},
  {
    id: 'q204',
    kind: 'question',
    text: 'What’s something you like to do whenever you travel to a new country?'
  },
  {
    id: 'q205',
    kind: 'question',
    text: 'Who on the team would you like to swap jobs with for a day?'
  },
  {
    id: 'q206',
    kind: 'question',
    text: 'It’s your first day on the job as an evil villain. What’s the first piece of mischief you commit?'
  },
  {
    id: 'q207',
    kind: 'question',
    text: 'Who’s an ex-colleague from this job or another that you still think about?'
  },
  {id: 'q208', kind: 'question', text: 'What’s an adult problem nobody prepared you for?'},
  {
    id: 'q209',
    kind: 'question',
    text: 'What does your family think you do for work?',
    legacyTexts: [
      'What do your family think you do for work?',
      'What do your parents think you do for work?'
    ]
  },
  {
    id: 'q210',
    kind: 'question',
    text: 'What’s a book that affected you so deeply (emotionally or intellectually) that you still regularly think about it?'
  },
  {id: 'q211', kind: 'question', text: 'What’s something that doesn’t deserve the hate it gets?'},
  {id: 'q212', kind: 'question', text: 'What’s a simple life hack that everyone can benefit from?'},
  {id: 'q213', kind: 'question', text: 'What is a lesson you feel you learned too late in life?'},
  {
    id: 'q214',
    kind: 'question',
    text: 'If buying groceries were a game, what would be one of the loading screen tips?'
  },
  {id: 'q215', kind: 'question', text: 'What’s one of your recent pet peeves?'},
  {id: 'q216', kind: 'question', text: 'How would your best friend describe you?'},
  {
    id: 'q217',
    kind: 'question',
    text: 'Congratulations! You’ve been chosen to represent your country in a global competition. What sport or activity are you doing?'
  },
  {
    id: 'q218',
    kind: 'question',
    text: 'What’s a small victory you had this week that might seem trivial but was important to you?'
  },
  {
    id: 'q219',
    kind: 'question',
    text: 'If you could have any author, living or dead, write the story of your life, who would it be and why?'
  },
  {
    id: 'q220',
    kind: 'question',
    text: 'Imagine you could teleport to any place in the world for your next meal. Where would you go and what would you eat?'
  },
  {
    id: 'q221',
    kind: 'question',
    text: 'What’s one song that always boosts your mood, no matter how many times you hear it?'
  },
  {
    id: 'q222',
    kind: 'question',
    text: 'What’s something you would like to do again for the first time?'
  },
  {id: 'q223', kind: 'question', text: 'What’s a completely boring fact about you?'},
  {
    id: 'q224',
    kind: 'question',
    text: 'If someone wanted to summon you, which three ingredients would they throw into the cauldron?'
  },
  {
    id: 'q225',
    kind: 'question',
    text: 'How many seagulls would you have to find in your house before you suspected it was a prank?'
  },
  {
    id: 'q226',
    kind: 'question',
    text: 'What’s your mundane kryptonite: the small, everyday thing that always defeats you?'
  },
  {
    id: 'q227',
    kind: 'question',
    text: 'What’s a minor inconvenience that got the better of you recently?'
  },
  {id: 'q228', kind: 'question', text: 'What’s your best kitchen disaster story?'},
  {id: 'q229', kind: 'question', text: 'What’s a past fashion choice you’d rather forget?'},
  {id: 'q230', kind: 'question', text: 'What’s a weird food combination you secretly love?'},
  {id: 'q231', kind: 'question', text: 'What’s your most harmless hot take?'},
  {
    id: 'q232',
    kind: 'question',
    text: 'What’s a skill you’re weirdly good at that you’d never put on a job application?'
  },
  {id: 'q233', kind: 'question', text: 'What’s a harmless rule you secretly love to break?'},
  {id: 'q234', kind: 'question', text: 'What’s a superstition or myth you believed as a kid?'},
  {id: 'q235', kind: 'question', text: 'What’s your closest brush with fame?'},
  {id: 'q236', kind: 'question', text: 'Did you ever have a nickname? How did you get it?'},
  {
    id: 'q237',
    kind: 'question',
    text: 'What’s the most recent photo on your phone, and what’s the story behind it?'
  },
  {id: 'q238', kind: 'question', text: 'What rabbit hole have you fallen down lately?'},
  {id: 'q239', kind: 'question', text: 'What song has been stuck in your head this week?'},
  {id: 'q240', kind: 'question', text: 'What three words sum up your week so far?'},
  {
    id: 'q241',
    kind: 'question',
    text: 'If your week so far were a product review, how many stars would it get, and what’s the headline?'
  },
  {
    id: 'q242',
    kind: 'question',
    text: 'What’s making you feel heavy, and what’s making you feel lighter right now?'
  },
  {
    id: 'q243',
    kind: 'question',
    text: 'What’s your rose (a highlight), bud (something you’re looking forward to), and thorn (a challenge) this week?'
  },
  {
    id: 'q244',
    kind: 'question',
    text: 'What’s something you’ve changed your mind about recently, big or small?'
  },
  {id: 'q245', kind: 'question', text: 'What sound can you hear right now?'},
  {id: 'q246', kind: 'question', text: 'What’s the weather doing outside your window right now?'},
  {id: 'q247', kind: 'question', text: 'What’s a sign that the season is changing where you live?'},
  {
    id: 'q248',
    kind: 'question',
    text: 'What’s your town or city famous for, even if only locals know it?'
  },
  {
    id: 'q249',
    kind: 'question',
    text: 'What local snack would you send the team so we could taste where you live?'
  },
  {
    id: 'q250',
    kind: 'question',
    text: 'What’s the best or strangest place you’ve ever worked from?'
  },
  {id: 'q251', kind: 'question', text: 'What’s a path you almost took but didn’t?'},
  {id: 'q252', kind: 'question', text: 'What’s a gift you received that you deeply loved?'},
  {
    id: 'q253',
    kind: 'question',
    text: 'What’s a failure, or apparent failure, that set you up for something good later?'
  },
  {
    id: 'q254',
    kind: 'question',
    text: 'If you could give aliens three gifts on behalf of humanity, what would you choose?'
  },
  {
    id: 'q255',
    kind: 'question',
    text: 'What did you do this week that future you will thank you for?'
  },
  {
    id: 'q256',
    kind: 'question',
    text: 'What’s a skill you’ve picked up from someone on this team?'
  },
  {id: 'q257', kind: 'question', text: 'What’s a compliment you got recently that stuck with you?'},
  {id: 'q258', kind: 'question', text: 'Who outside this team made your week easier, and how?'},
  {id: 'q259', kind: 'question', text: 'What’s one thing you’d like help with this week?'},
  {id: 'q260', kind: 'question', text: 'What’s the best question someone asked you lately?'},
  {id: 'q261', kind: 'question', text: 'What’s a place you’d love to show this team, and why?'},
  {id: 'q262', kind: 'question', text: 'What’s a tiny habit that made your life better?'},
  {
    id: 'q263',
    kind: 'question',
    text: 'What’s something you’re better at than you were a year ago?'
  },
  {
    id: 'q264',
    kind: 'question',
    text: 'What’s a small decision you made this week that mattered more than you expected?'
  },
  {
    id: 'q265',
    kind: 'question',
    text: 'What’s something you do differently from most people you know?'
  },
  {id: 'q266', kind: 'question', text: 'What does a really good day at work look like for you?'},
  {
    id: 'q267',
    kind: 'question',
    text: 'What’s something you’d happily spend a whole Saturday learning?'
  },
  {id: 'q268', kind: 'question', text: 'When do you feel most like yourself at work?'},
  {id: 'q269', kind: 'question', text: 'What’s a recent moment when you felt really useful?'},
  {
    id: 'q270',
    kind: 'question',
    text: 'What’s something about where you grew up that still shows in how you work?'
  },
  {id: 'q271', kind: 'question', text: 'What’s a conversation that changed how you see something?'},
  {
    id: 'q272',
    kind: 'question',
    text: 'What’s something you’ve started noticing that you used to walk past?'
  },
  {id: 'q273', kind: 'question', text: 'What’s a tradition you’ve started, or want to start?'},
  {
    id: 'q274',
    kind: 'question',
    text: 'What’s one thing that would make next week better than this one?'
  },
  {id: 'q275', kind: 'question', text: 'Who taught you something you still use every day?'},
  {
    id: 'q276',
    kind: 'question',
    text: 'What’s something you’re looking forward to telling us about next time?'
  },
  {id: 'q277', kind: 'question', text: 'What does rest actually look like for you?'},
  {
    id: 'q278',
    kind: 'question',
    text: 'What’s a rule you made for yourself that you actually keep?'
  },
  {
    id: 'q279',
    kind: 'question',
    text: 'What’s something you’re working on that we haven’t heard about?'
  },
  {
    id: 'p01',
    kind: 'picture',
    text: 'If you had to describe how you’re feeling right now as a weather pattern, what’s your forecast?'
  },
  {
    id: 'p02',
    kind: 'picture',
    text: 'If you had to describe how you’re feeling right now as an amusement park ride, what ride are you on?'
  },
  {
    id: 'p03',
    kind: 'picture',
    text: 'Show us what’s taking up the most room in your head this week.'
  },
  {id: 'p04', kind: 'picture', text: 'Show us the last thing that made you laugh out loud.'},
  {id: 'p05', kind: 'picture', text: 'Show us your perfect Saturday morning.'},
  {id: 'p06', kind: 'picture', text: 'Show us something you’re quietly proud of.'},
  {id: 'p07', kind: 'picture', text: 'Show us where you do your best thinking.'},
  {id: 'p08', kind: 'picture', text: 'Show us your week as a scene from a film.'},
  {id: 'p09', kind: 'picture', text: 'Show us what you’d be doing right now if you weren’t here.'},
  {id: 'p10', kind: 'picture', text: 'Show us what your brain looks like at 4 pm.'},
  {id: 'p11', kind: 'picture', text: 'Show us a place you’d go back to tomorrow.'},
  {id: 'p12', kind: 'picture', text: 'Show us the energy you’re bringing today.'},
  {id: 'p13', kind: 'picture', text: 'Show us something that’s been surprisingly hard lately.'},
  {id: 'p14', kind: 'picture', text: 'Show us a small thing that made your week better.'},
  {id: 'p15', kind: 'picture', text: 'Show us a song, show or game you can’t stop thinking about.'},
  {id: 'p16', kind: 'picture', text: 'Show us how you get unstuck.'},
  {id: 'p17', kind: 'picture', text: 'Show us your victory dance.'},
  {id: 'p18', kind: 'picture', text: 'Show us how you handle a surprise deadline.'},
  {id: 'p19', kind: 'picture', text: 'Show us what your to-do list feels like.'},
  {id: 'p20', kind: 'picture', text: 'Show us your reaction to this morning’s inbox.'},
  {id: 'p21', kind: 'picture', text: 'Show us what your weekend looked like.'},
  {id: 'p22', kind: 'picture', text: 'Show us how you’d celebrate a big win.'},
  {
    id: 's01',
    kind: 'spectrum',
    text: 'Where do you recharge?',
    spectrum: {
      picture: 'recharge',
      ends: [
        {label: 'Alone', description: 'A quiet room and time to yourself'},
        {label: 'With people', description: 'A full table and plenty of talk'}
      ]
    }
  },
  {
    id: 's02',
    kind: 'spectrum',
    text: 'How do you make big decisions?',
    spectrum: {
      picture: 'decisions',
      ends: [
        {label: 'Gut feeling', description: 'You just know, and you go with it'},
        {label: 'Spreadsheet', description: 'Every pro and con, written down and scored'}
      ]
    }
  },
  {
    id: 's03',
    kind: 'spectrum',
    text: 'How’s your focus this week?',
    spectrum: {
      picture: 'focus',
      ends: [
        {label: 'Laser', description: 'One thing at a time, start to finish'},
        {label: 'All over the place', description: 'Ten tabs open and nothing finished'}
      ]
    }
  },
  {
    id: 's04',
    kind: 'spectrum',
    text: 'How full is your battery today?',
    spectrum: {
      picture: 'battery',
      ends: [
        {label: 'Empty', description: 'Running on fumes'},
        {label: 'Fully charged', description: 'Ready for anything'}
      ]
    }
  },
  {
    id: 's05',
    kind: 'spectrum',
    text: 'When you’re stuck, what do you do?',
    spectrum: {
      picture: 'stuck',
      ends: [
        {label: 'Push through alone', description: 'You keep digging until it works'},
        {label: 'Ask right away', description: 'You ask someone before you lose an hour'}
      ]
    }
  },
  {
    id: 's06',
    kind: 'spectrum',
    text: 'How do you like your feedback?',
    spectrum: {
      picture: 'feedback',
      ends: [
        {label: 'Gentle', description: 'Kind words first, then the point'},
        {label: 'Blunt', description: 'Straight to the point, no wrapping'}
      ]
    }
  },
  {
    id: 's07',
    kind: 'spectrum',
    text: 'How do you plan a trip?',
    spectrum: {
      picture: 'trip',
      ends: [
        {label: 'Every minute booked', description: 'A plan for each hour, tickets printed'},
        {label: 'No plan at all', description: 'You’ll figure it out when you land'}
      ]
    }
  },
  {
    id: 's08',
    kind: 'spectrum',
    text: 'How do you learn something new?',
    spectrum: {
      picture: 'learning',
      ends: [
        {label: 'Read the manual', description: 'Instructions first, cover to cover'},
        {label: 'Break it and see', description: 'Press every button and see what happens'}
      ]
    }
  },
  {
    id: 's09',
    kind: 'spectrum',
    text: 'How tidy is your desk right now?',
    spectrum: {
      picture: 'desk',
      ends: [
        {label: 'Spotless', description: 'Nothing out but what you need'},
        {label: 'Disaster', description: 'Mugs, cables and notes from last month'}
      ]
    }
  },
  {
    id: 's10',
    kind: 'spectrum',
    text: 'What’s the weather in your head today?',
    spectrum: {
      picture: 'weather',
      ends: [
        {label: 'Sunny', description: 'Clear skies, all good'},
        {label: 'Stormy', description: 'Thunder and a bit of rain'}
      ]
    }
  },
  {
    id: 's11',
    kind: 'spectrum',
    text: 'When do you do your best work?',
    spectrum: {
      picture: 'bestWork',
      ends: [
        {label: 'Early bird', description: 'Sharpest before lunch'},
        {label: 'Night owl', description: 'Just getting going when everyone logs off'}
      ]
    }
  },
  {
    id: 's12',
    kind: 'spectrum',
    text: 'How much noise do you need to focus?',
    spectrum: {
      picture: 'noise',
      ends: [
        {label: 'Total silence', description: 'Door closed, phone face down'},
        {label: 'Music up loud', description: 'Headphones on, volume high'}
      ]
    }
  },
  {
    id: 's13',
    kind: 'spectrum',
    text: 'How adventurous are you with food?',
    spectrum: {
      picture: 'food',
      ends: [
        {label: 'Same order every time', description: 'You know what you like'},
        {label: 'I’ll try anything', description: 'The stranger the dish, the better'}
      ]
    }
  },
  {
    id: 's14',
    kind: 'spectrum',
    text: 'How fast do you reply to messages?',
    spectrum: {
      picture: 'replies',
      ends: [
        {label: 'Right away', description: 'Read it, answered it, done'},
        {label: 'Days later', description: 'You’ll get to it, eventually'}
      ]
    }
  },
  {
    id: 's15',
    kind: 'spectrum',
    text: 'How do you feel about surprises?',
    spectrum: {
      picture: 'surprises',
      ends: [
        {label: 'Tell me everything', description: 'You like to know what’s coming'},
        {label: 'Surprise me', description: 'The less you know, the better'}
      ]
    }
  },
  {
    id: 's16',
    kind: 'spectrum',
    text: 'Beach or mountains: where would you rather be?',
    legacyTexts: ['Which do you prefer, oceans or mountains? Why?'],
    spectrum: {
      picture: 'beachOrMountains',
      ends: [
        {label: 'Beach', description: 'Sand, sun and the sound of waves'},
        {label: 'Mountains', description: 'Trails, pine trees and cool air'}
      ]
    }
  },
  {
    id: 's17',
    kind: 'spectrum',
    text: 'How big are your plans this weekend?',
    spectrum: {
      picture: 'weekend',
      ends: [
        {label: 'Down to earth', description: 'The couch, a book, maybe groceries'},
        {label: 'Out of this world', description: 'A trip, a concert or a big project'}
      ]
    }
  },
  {
    id: 's18',
    kind: 'spectrum',
    text: 'How’s the pressure this week?',
    spectrum: {
      picture: 'pressure',
      ends: [
        {label: 'Cool as ice', description: 'Calm, with time to spare'},
        {label: 'Boiling over', description: 'More is due than you can get done'}
      ]
    }
  }
]
