/**
 * Ready-made skill trees for the Competence page. Using one creates an objective (and its skill
 * category when missing) with every step, description and sub-task below, all unchecked.
 * Lengths stay under `PRODUCT.why` caps and colors come from the category palette (see tests).
 */

export interface SkillTemplateDomain {
  id: string;
  /** Skill category name; an existing category with the same name is reused. */
  name: string;
  /** MaterialCommunityIcons name. */
  icon: string;
  color: string;
}

export interface SkillTemplateStep {
  title: string;
  /** MaterialCommunityIcons name. */
  icon: string;
  detail: string;
  subtasks: readonly string[];
}

export interface SkillTreeTemplate {
  id: string;
  domainId: string;
  title: string;
  summary: string;
  steps: readonly SkillTemplateStep[];
}

export const SKILL_TEMPLATE_DOMAINS: readonly SkillTemplateDomain[] = [
  { id: 'code', name: 'Programming', icon: 'code-tags', color: '#4C9BFF' },
  { id: 'fitness', name: 'Fitness', icon: 'dumbbell', color: '#FF6B6B' },
  { id: 'languages', name: 'Languages', icon: 'translate', color: '#38C6D9' },
  { id: 'music', name: 'Music', icon: 'music', color: '#7C6CFF' },
  { id: 'art', name: 'Art', icon: 'palette', color: '#E57AA8' },
  { id: 'finance', name: 'Finance', icon: 'piggy-bank', color: '#4FD18B' },
  { id: 'cooking', name: 'Cooking', icon: 'chef-hat', color: '#F28C5B' },
  { id: 'mind', name: 'Mind', icon: 'meditation', color: '#AF7AC5' },
  { id: 'career', name: 'Career', icon: 'briefcase-outline', color: '#E2B144' },
];

export const SKILL_TREE_TEMPLATES: readonly SkillTreeTemplate[] = [
  // Programming
  {
    id: 'web-dev',
    domainId: 'code',
    title: 'Web developer foundations',
    summary: 'From your first HTML page to a deployed React app.',
    steps: [
      {
        title: 'HTML structure',
        icon: 'language-html5',
        detail: 'Learn how a page is built: semantic tags, links, images, lists and forms.',
        subtasks: [
          'Build a one-page CV in plain HTML',
          'Use header, main, section and footer',
          'Create a contact form',
        ],
      },
      {
        title: 'CSS and layout',
        icon: 'language-css3',
        detail: 'Style pages and place elements with Flexbox and Grid. Make them work on a phone.',
        subtasks: [
          'Style your CV page',
          'Rebuild a layout with Flexbox',
          'Rebuild a layout with Grid',
          'Add a mobile breakpoint',
        ],
      },
      {
        title: 'JavaScript basics',
        icon: 'language-javascript',
        detail: 'Variables, functions, arrays, objects, loops and the DOM.',
        subtasks: ['Finish 20 small exercises', 'Make a to-do list in the browser', 'Handle click and submit events'],
      },
      {
        title: 'Git and GitHub',
        icon: 'git',
        detail: 'Track every change and publish your code.',
        subtasks: ['Commit, branch and merge locally', 'Push a project to GitHub', 'Open your first pull request'],
      },
      {
        title: 'Async JavaScript and APIs',
        icon: 'cloud-download-outline',
        detail: 'Promises, async/await and fetch. Read JSON from a public API.',
        subtasks: ['Fetch data from a public API', 'Show loading and error states', 'Build a small weather app'],
      },
      {
        title: 'React fundamentals',
        icon: 'react',
        detail: 'Components, props, state and effects. Think in reusable pieces.',
        subtasks: [
          'Follow the official React tutorial',
          'Rebuild the to-do list in React',
          'Split a page into components',
        ],
      },
      {
        title: 'Deploy a portfolio',
        icon: 'rocket-launch-outline',
        detail: 'Put a real project online and share the link.',
        subtasks: ['Pick a host (Vercel, Netlify…)', 'Deploy from GitHub', 'Add three projects to the portfolio'],
      },
    ],
  },
  {
    id: 'python',
    domainId: 'code',
    title: 'Learn Python',
    summary: 'Write scripts that automate real tasks, then a first project.',
    steps: [
      {
        title: 'Setup and first script',
        icon: 'language-python',
        detail: 'Install Python and an editor, run a script from the terminal.',
        subtasks: ['Install Python and VS Code', 'Run hello.py', 'Use the interactive shell'],
      },
      {
        title: 'Core syntax',
        icon: 'code-braces',
        detail: 'Types, conditions, loops, functions and error handling.',
        subtasks: ['Write 10 small functions', 'Use try / except', 'Solve 5 beginner exercises'],
      },
      {
        title: 'Data structures',
        icon: 'format-list-bulleted',
        detail: 'Lists, dictionaries, sets, tuples and comprehensions.',
        subtasks: ['Count words in a text', 'Group items with a dictionary', 'Rewrite loops as comprehensions'],
      },
      {
        title: 'Files and modules',
        icon: 'folder-outline',
        detail: 'Read and write files, CSV and JSON. Split code into modules.',
        subtasks: ['Parse a CSV file', 'Save results as JSON', 'Install a package with pip'],
      },
      {
        title: 'Automate a chore',
        icon: 'robot-outline',
        detail: 'Pick a boring task in your life and make a script do it.',
        subtasks: ['Rename files in a folder', 'Scrape or fetch some data', 'Schedule the script to run'],
      },
      {
        title: 'Object-oriented Python',
        icon: 'cube-outline',
        detail: 'Classes, methods and when to use them.',
        subtasks: ['Model a small game with classes', 'Use dataclasses'],
      },
      {
        title: 'Final project',
        icon: 'flag-checkered',
        detail: 'Build something you will use: a CLI tool, a bot or a small web API.',
        subtasks: ['Write a short plan', 'Build it', 'Add a README and publish it'],
      },
    ],
  },
  // Fitness
  {
    id: 'run-10k',
    domainId: 'fitness',
    title: 'Run your first 10k',
    summary: 'From the couch to 10 km in about three months.',
    steps: [
      {
        title: 'Gear and baseline',
        icon: 'shoe-sneaker',
        detail: 'Get comfortable shoes and note where you start.',
        subtasks: ['Get running shoes that fit', 'Walk-run 20 minutes and note how it felt'],
      },
      {
        title: 'Run-walk intervals',
        icon: 'walk',
        detail: 'Alternate one minute of running with walking, three times a week.',
        subtasks: ['Week 1: 8 × 1 min run', 'Week 2: 6 × 2 min run', 'Week 3: 5 × 3 min run'],
      },
      {
        title: 'Run 20 minutes non-stop',
        icon: 'run',
        detail: 'Keep a pace where you can still talk.',
        subtasks: ['Run 10 minutes non-stop', 'Run 15 minutes non-stop', 'Run 20 minutes non-stop'],
      },
      {
        title: 'Finish a 5k',
        icon: 'medal-outline',
        detail: 'Your first milestone. Slow is fine.',
        subtasks: ['Run 4 km', 'Run 5 km', 'Note your 5k time'],
      },
      {
        title: 'Build endurance',
        icon: 'heart-pulse',
        detail: 'Add one long, easy run each week, about 10% longer each time.',
        subtasks: ['Long run of 6 km', 'Long run of 7 km', 'Long run of 8 km', 'Add stretching after runs'],
      },
      {
        title: 'Run 10 km',
        icon: 'trophy-outline',
        detail: 'Rest well the days before. Start slower than you think.',
        subtasks: ['Run 9 km', 'Plan the route or sign up for a race', 'Finish 10 km'],
      },
    ],
  },
  {
    id: 'bodyweight',
    domainId: 'fitness',
    title: 'Bodyweight strength',
    summary: 'Push-ups, squats, core, and your first pull-up.',
    steps: [
      {
        title: 'Movement basics',
        icon: 'human',
        detail: 'Learn clean form before adding volume.',
        subtasks: ['Practice a full squat', 'Hold a plank 30 s', 'Do 5 knee push-ups with good form'],
      },
      {
        title: 'Three sessions a week',
        icon: 'calendar-check',
        detail: 'Full-body routine: squats, push-ups, rows, plank. Rest a day between sessions.',
        subtasks: ['Write your routine', 'Complete 2 weeks without skipping'],
      },
      {
        title: '10 full push-ups',
        icon: 'arm-flex',
        detail: 'Progress from incline to floor push-ups.',
        subtasks: ['3 × 10 incline push-ups', '3 × 5 full push-ups', '10 full push-ups in a row'],
      },
      {
        title: 'Strong legs',
        icon: 'run-fast',
        detail: 'Lunges, split squats and single-leg work.',
        subtasks: ['3 × 20 squats', '3 × 10 lunges per leg', '5 Bulgarian split squats per leg'],
      },
      {
        title: 'Solid core',
        icon: 'shield-outline',
        detail: 'Plank, side plank and hollow hold.',
        subtasks: ['Plank 60 s', 'Side plank 30 s each side', 'Hollow hold 20 s'],
      },
      {
        title: 'First pull-up',
        icon: 'trophy-outline',
        detail: 'Dead hangs, negatives and rows lead to the first full rep.',
        subtasks: ['Dead hang 30 s', '5 slow negatives', 'One full pull-up'],
      },
    ],
  },
  // Languages
  {
    id: 'language-b1',
    domainId: 'languages',
    title: 'Reach B1 in a new language',
    summary: 'Hold a real conversation about everyday topics.',
    steps: [
      {
        title: 'Sounds and basics',
        icon: 'alphabetical-variant',
        detail: 'Alphabet, pronunciation, greetings and numbers.',
        subtasks: ['Learn the sounds of the alphabet', 'Introduce yourself in 5 sentences', 'Count to 100'],
      },
      {
        title: 'Core vocabulary',
        icon: 'cards-outline',
        detail: 'The 1000 most common words cover most daily speech. Review with spaced repetition.',
        subtasks: ['Set up a flashcard app', 'Learn 300 words', 'Learn 600 words', 'Learn 1000 words'],
      },
      {
        title: 'Essential grammar',
        icon: 'book-open-variant',
        detail: 'Present, past and future, questions and negation.',
        subtasks: ['Present tense', 'Past tense', 'Future tense', 'Ask and answer questions'],
      },
      {
        title: 'Daily listening',
        icon: 'headphones',
        detail: 'Podcasts, videos and series made for learners, then for natives.',
        subtasks: ['Find a learner podcast', 'Listen 15 minutes a day for a month', 'Watch an episode with subtitles'],
      },
      {
        title: 'Speak with people',
        icon: 'account-voice',
        detail: 'Find a tutor or a language exchange partner. Mistakes are part of it.',
        subtasks: ['Book a first conversation', 'Hold 10 conversations', 'Talk 15 minutes without switching'],
      },
      {
        title: 'Read and write',
        icon: 'pencil-outline',
        detail: 'Graded readers, short articles and a small journal in the language.',
        subtasks: ['Read a graded reader', 'Write 5 journal entries', 'Get a text corrected'],
      },
      {
        title: 'B1 check',
        icon: 'certificate-outline',
        detail: 'Take a practice test or a real exam to confirm the level.',
        subtasks: ['Take a free placement test', 'Pass a B1 practice exam'],
      },
    ],
  },
  {
    id: 'japanese',
    domainId: 'languages',
    title: 'Japanese from zero',
    summary: 'Kana, first kanji and simple conversations.',
    steps: [
      {
        title: 'Hiragana',
        icon: 'alphabet-latin',
        detail: '46 basic characters. Read them all before moving on.',
        subtasks: ['Learn the first 23', 'Learn the remaining 23', 'Read a hiragana-only text'],
      },
      {
        title: 'Katakana',
        icon: 'alphabetical',
        detail: 'Used for loan words and names.',
        subtasks: ['Learn all 46 katakana', 'Write your name in katakana'],
      },
      {
        title: 'First 100 kanji',
        icon: 'draw',
        detail: 'Learn meaning and common readings with a spaced repetition deck.',
        subtasks: ['First 25 kanji', 'First 50 kanji', 'First 100 kanji'],
      },
      {
        title: 'Basic grammar',
        icon: 'book-open-variant',
        detail: 'Particles は, が, を, に, で; polite verb forms; adjectives.',
        subtasks: ['Particles', 'Masu form', 'Te form', 'I and na adjectives'],
      },
      {
        title: 'Listening practice',
        icon: 'headphones',
        detail: 'Slow podcasts and anime with Japanese subtitles.',
        subtasks: ['Listen daily for 2 weeks', 'Watch an episode with Japanese subtitles'],
      },
      {
        title: 'First conversation',
        icon: 'chat-outline',
        detail: 'Introduce yourself and talk about hobbies with a tutor or a friend.',
        subtasks: ['Prepare a self-introduction', 'Have a 10 minute talk'],
      },
    ],
  },
  // Music
  {
    id: 'guitar',
    domainId: 'music',
    title: 'Guitar from zero',
    summary: 'Chords, rhythm and your first full songs.',
    steps: [
      {
        title: 'Hold and tune',
        icon: 'guitar-acoustic',
        detail: 'Posture, tuning with an app and how to hold the pick.',
        subtasks: ['Tune the guitar by ear or app', 'Learn the string names'],
      },
      {
        title: 'First open chords',
        icon: 'music-note',
        detail: 'Em, Am, C, G, D. Fingertips will hurt for a week, that is normal.',
        subtasks: ['Em and Am', 'C and G', 'D', 'Switch between two chords in 2 s'],
      },
      {
        title: 'Strumming patterns',
        icon: 'metronome',
        detail: 'Play in time with a metronome, down-up patterns.',
        subtasks: ['Down strums at 60 bpm', 'Down-down-up-up-down-up', 'Change chords on the beat'],
      },
      {
        title: 'First full song',
        icon: 'playlist-music',
        detail: 'Pick a 3 or 4 chord song you love and play it start to finish.',
        subtasks: ['Choose the song', 'Play it with the recording', 'Record yourself'],
      },
      {
        title: 'Barre chords',
        icon: 'hand-back-right-outline',
        detail: 'F and Bm unlock most songs.',
        subtasks: ['F major', 'B minor', 'Move a barre shape up the neck'],
      },
      {
        title: 'Pentatonic and solos',
        icon: 'music-clef-treble',
        detail: 'The minor pentatonic scale, bends and a simple solo.',
        subtasks: ['Learn box 1', 'Improvise over a backing track', 'Learn a short solo'],
      },
    ],
  },
  {
    id: 'piano',
    domainId: 'music',
    title: 'Piano foundations',
    summary: 'Read notes, play with both hands, accompany a song.',
    steps: [
      {
        title: 'Keyboard and posture',
        icon: 'piano',
        detail: 'Find middle C, name every white key, sit and curve the fingers.',
        subtasks: ['Name all white keys', 'Learn finger numbers'],
      },
      {
        title: 'Read notes',
        icon: 'music-clef-treble',
        detail: 'Treble and bass clef, note values and rests.',
        subtasks: ['Treble clef notes', 'Bass clef notes', 'Read a simple melody'],
      },
      {
        title: 'Major scales',
        icon: 'stairs',
        detail: 'C, G and F major with correct fingering, hands separately then together.',
        subtasks: ['C major', 'G major', 'F major', 'Hands together'],
      },
      {
        title: 'Chords and inversions',
        icon: 'music-note-plus',
        detail: 'Major and minor triads and their inversions.',
        subtasks: ['Triads on every white key', 'Inversions of C, F and G', 'Play I–V–vi–IV'],
      },
      {
        title: 'Both hands together',
        icon: 'hand-clap',
        detail: 'Melody in the right hand, chords in the left.',
        subtasks: ['Play a beginner piece', 'Keep steady tempo with a metronome'],
      },
      {
        title: 'Play a full piece',
        icon: 'trophy-outline',
        detail: 'Learn a piece you love from start to finish and record it.',
        subtasks: ['Choose the piece', 'Learn it section by section', 'Record a clean take'],
      },
    ],
  },
  // Art
  {
    id: 'drawing',
    domainId: 'art',
    title: 'Drawing fundamentals',
    summary: 'Lines, shapes, perspective, light and figures.',
    steps: [
      {
        title: 'Confident lines',
        icon: 'pencil-outline',
        detail: 'Draw from the shoulder. Fill pages with straight lines, curves and ellipses.',
        subtasks: ['5 pages of lines', '5 pages of ellipses'],
      },
      {
        title: 'Basic forms',
        icon: 'cube-outline',
        detail: 'See objects as boxes, spheres, cylinders and cones.',
        subtasks: ['Draw 50 boxes', 'Draw objects from simple forms'],
      },
      {
        title: 'Perspective',
        icon: 'vector-polyline',
        detail: 'One, two and three point perspective.',
        subtasks: ['One-point room', 'Two-point street', 'Three-point building'],
      },
      {
        title: 'Light and shadow',
        icon: 'white-balance-sunny',
        detail: 'Values, cast shadows and shading forms.',
        subtasks: ['Value scale in 5 steps', 'Shade a sphere and a cube', 'Still life from life'],
      },
      {
        title: 'Figure drawing',
        icon: 'human-handsup',
        detail: 'Gesture, proportions and anatomy basics.',
        subtasks: ['50 gesture drawings', 'Learn head-based proportions', 'Draw hands and feet'],
      },
      {
        title: 'Finished illustration',
        icon: 'image-frame',
        detail: 'Combine everything in one finished piece.',
        subtasks: ['Thumbnail 5 compositions', 'Finish one piece', 'Share it'],
      },
    ],
  },
  {
    id: 'photography',
    domainId: 'art',
    title: 'Photography basics',
    summary: 'Master exposure, composition and editing.',
    steps: [
      {
        title: 'Know your camera',
        icon: 'camera-outline',
        detail: 'Modes, focus and the menus you actually need. A phone works too.',
        subtasks: ['Read the quick guide', 'Shoot in a manual or pro mode'],
      },
      {
        title: 'Exposure triangle',
        icon: 'camera-iris',
        detail: 'Aperture, shutter speed and ISO, and how they trade off.',
        subtasks: ['Blur a background', 'Freeze motion', 'Shoot a low-light scene'],
      },
      {
        title: 'Composition',
        icon: 'grid',
        detail: 'Rule of thirds, leading lines, framing and negative space.',
        subtasks: ['One photo per rule', 'Shoot the same subject 10 ways'],
      },
      {
        title: 'Light',
        icon: 'weather-sunset',
        detail: 'Golden hour, hard and soft light, backlight.',
        subtasks: ['Golden hour walk', 'Portrait by a window'],
      },
      {
        title: 'Editing',
        icon: 'tune-variant',
        detail: 'Crop, exposure, white balance and color in an editor.',
        subtasks: ['Edit 10 photos', 'Build a consistent style'],
      },
      {
        title: 'Photo series',
        icon: 'image-multiple-outline',
        detail: 'Tell a story with a set of 10 photos.',
        subtasks: ['Pick a theme', 'Shoot and select 10', 'Share the series'],
      },
    ],
  },
  // Finance
  {
    id: 'money-basics',
    domainId: 'finance',
    title: 'Personal finance foundations',
    summary: 'Know where money goes, build a cushion and plan ahead.',
    steps: [
      {
        title: 'Track spending',
        icon: 'receipt',
        detail: 'Write down every expense for a month, without judging.',
        subtasks: ['Pick an app or a sheet', 'Track for 30 days', 'Sort expenses into categories'],
      },
      {
        title: 'Make a budget',
        icon: 'calculator-variant-outline',
        detail: 'Give every euro a job: needs, wants and savings.',
        subtasks: ['List fixed costs', 'Set monthly limits', 'Review at month end'],
      },
      {
        title: 'Emergency fund',
        icon: 'shield-check-outline',
        detail: 'Save a cushion for surprises, often a few months of expenses.',
        subtasks: ['Open a separate savings account', 'Automate a monthly transfer', 'Reach one month of expenses'],
      },
      {
        title: 'Handle debt',
        icon: 'credit-card-off-outline',
        detail: 'List debts and pay the most expensive ones first.',
        subtasks: ['List every debt and its rate', 'Choose a payoff method', 'Pay off one debt'],
      },
      {
        title: 'Learn how investing works',
        icon: 'chart-line',
        detail: 'Understand risk, diversification, fees and the long term before investing.',
        subtasks: ['Read a beginner book', 'Understand index funds and fees', 'Write your own rules'],
      },
      {
        title: 'Yearly money review',
        icon: 'calendar-star',
        detail: 'Check goals, subscriptions and contracts once a year.',
        subtasks: ['Cancel unused subscriptions', 'Set next year’s savings goal'],
      },
    ],
  },
  // Cooking
  {
    id: 'home-cooking',
    domainId: 'cooking',
    title: 'Home cooking essentials',
    summary: 'Knife skills, core techniques and a weekly meal plan.',
    steps: [
      {
        title: 'Kitchen setup',
        icon: 'silverware-fork-knife',
        detail: 'A sharp knife, a board, a pan, a pot and a basic pantry.',
        subtasks: ['Stock the pantry basics', 'Sharpen or buy a chef’s knife'],
      },
      {
        title: 'Knife skills',
        icon: 'knife',
        detail: 'Safe grip, dice, slice and mince.',
        subtasks: ['Dice an onion', 'Mince garlic', 'Julienne a carrot'],
      },
      {
        title: 'Core techniques',
        icon: 'fire',
        detail: 'Boil, sauté, roast and braise.',
        subtasks: ['Perfect pasta', 'Sauté vegetables', 'Roast a chicken or vegetables', 'Braise a stew'],
      },
      {
        title: 'Seasoning and sauces',
        icon: 'shaker-outline',
        detail: 'Salt, acid, fat and heat. A few mother sauces and a vinaigrette.',
        subtasks: ['Make a vinaigrette', 'Make a tomato sauce', 'Make a béchamel'],
      },
      {
        title: '10 signature recipes',
        icon: 'book-open-page-variant-outline',
        detail: 'Build a repertoire you can cook without a recipe.',
        subtasks: ['3 recipes', '6 recipes', '10 recipes'],
      },
      {
        title: 'Weekly meal prep',
        icon: 'calendar-week',
        detail: 'Plan the week, shop once, cook in batches.',
        subtasks: ['Plan a week of meals', 'Batch cook on Sunday', 'Keep it up for a month'],
      },
    ],
  },
  // Mind
  {
    id: 'meditation',
    domainId: 'mind',
    title: 'Daily meditation',
    summary: 'From two minutes to a steady 20 minute practice.',
    steps: [
      {
        title: 'Two minutes a day',
        icon: 'meditation',
        detail: 'Sit, breathe and count breaths. Same time every day.',
        subtasks: ['Choose a time and place', 'Meditate 7 days in a row'],
      },
      {
        title: 'Guided sessions',
        icon: 'headphones',
        detail: 'Use guided audio to learn the main techniques.',
        subtasks: ['Breath focus', 'Body scan', 'Loving-kindness'],
      },
      {
        title: '10 minutes',
        icon: 'timer-outline',
        detail: 'Extend sessions slowly. Wandering thoughts are part of the practice.',
        subtasks: ['10 minutes for 2 weeks', 'Try it without guidance'],
      },
      {
        title: 'Mindful moments',
        icon: 'leaf',
        detail: 'Bring attention to daily acts: eating, walking, washing up.',
        subtasks: ['One mindful meal a day', 'A mindful walk each week'],
      },
      {
        title: '20 minute practice',
        icon: 'trophy-outline',
        detail: 'A full session, most days.',
        subtasks: ['20 minutes 5 days a week for a month'],
      },
    ],
  },
  {
    id: 'sleep',
    domainId: 'mind',
    title: 'Better sleep',
    summary: 'A steady rhythm and an evening routine that works.',
    steps: [
      {
        title: 'Sleep log',
        icon: 'notebook-outline',
        detail: 'Note bedtime, wake time and how rested you feel for two weeks.',
        subtasks: ['Log 14 nights', 'Spot patterns'],
      },
      {
        title: 'Fixed wake time',
        icon: 'alarm',
        detail: 'Wake at the same time every day, weekends included.',
        subtasks: ['Choose a wake time', 'Hold it for 3 weeks'],
      },
      {
        title: 'Evening routine',
        icon: 'weather-night',
        detail: 'Dim lights, no screens for the last 30 minutes, a calm ritual.',
        subtasks: ['Write the routine', 'Screens out of the bedroom', 'Follow it 5 nights a week'],
      },
      {
        title: 'Daytime habits',
        icon: 'white-balance-sunny',
        detail: 'Morning light, movement, and no caffeine late in the day.',
        subtasks: ['10 minutes of morning light', 'No caffeine after 2 pm'],
      },
      {
        title: 'Bedroom setup',
        icon: 'bed-outline',
        detail: 'Cool, dark and quiet.',
        subtasks: ['Block light', 'Reduce noise', 'Check the temperature'],
      },
    ],
  },
  // Career
  {
    id: 'public-speaking',
    domainId: 'career',
    title: 'Public speaking',
    summary: 'Speak clearly and calmly in front of a group.',
    steps: [
      {
        title: 'Record yourself',
        icon: 'video-outline',
        detail: 'Talk 2 minutes on any topic and watch it back.',
        subtasks: ['Record a 2 minute talk', 'List 3 things to improve'],
      },
      {
        title: 'Structure a talk',
        icon: 'format-list-numbered',
        detail: 'One message, three points, a clear opening and ending.',
        subtasks: ['Write a 5 minute outline', 'Open with a story or question'],
      },
      {
        title: 'Voice and body',
        icon: 'account-voice',
        detail: 'Pace, pauses, eye contact and gestures.',
        subtasks: ['Practice pausing', 'Drop filler words', 'Stand and move with purpose'],
      },
      {
        title: 'Handle nerves',
        icon: 'heart-pulse',
        detail: 'Breathing, preparation and reframing stress as energy.',
        subtasks: ['Learn box breathing', 'Rehearse 3 times before a talk'],
      },
      {
        title: 'Small audience',
        icon: 'account-group-outline',
        detail: 'Present to friends, a team or a club.',
        subtasks: ['Present to 3 people', 'Ask for feedback'],
      },
      {
        title: 'Real talk',
        icon: 'presentation',
        detail: 'Give a talk at work, a meetup or an event.',
        subtasks: ['Find an occasion', 'Give the talk', 'Review the recording'],
      },
    ],
  },
  {
    id: 'deep-work',
    domainId: 'career',
    title: 'Deep work system',
    summary: 'Plan your week and protect long focus blocks.',
    steps: [
      {
        title: 'Capture everything',
        icon: 'inbox-arrow-down-outline',
        detail: 'One trusted list for every task and idea.',
        subtasks: ['Pick one tool', 'Empty your head into it'],
      },
      {
        title: 'Weekly planning',
        icon: 'calendar-week',
        detail: 'Each week, choose the few things that matter most.',
        subtasks: ['Weekly review every Sunday', 'Pick 3 key outcomes'],
      },
      {
        title: 'Focus blocks',
        icon: 'timer-sand',
        detail: 'Use Pomodoro sessions for hard work, phone out of reach.',
        subtasks: ['4 Pomodoros a day', 'Block focus time in the calendar'],
      },
      {
        title: 'Cut distractions',
        icon: 'bell-off-outline',
        detail: 'Notifications off, email at set times, blocked sites.',
        subtasks: ['Turn off non-essential notifications', 'Check email twice a day'],
      },
      {
        title: 'Shutdown ritual',
        icon: 'power',
        detail: 'End the day by reviewing and planning tomorrow.',
        subtasks: ['Write the ritual', 'Do it for 2 weeks'],
      },
    ],
  },
];

export function skillTemplateDomain(id: string): SkillTemplateDomain | undefined {
  return SKILL_TEMPLATE_DOMAINS.find((domain) => domain.id === id);
}

export function findSkillTreeTemplate(id: string): SkillTreeTemplate | undefined {
  return SKILL_TREE_TEMPLATES.find((template) => template.id === id);
}

/** Template title, or "Title 2", "Title 3"… when the category already holds that title. */
export function uniqueObjectiveTitle(title: string, taken: readonly string[], maxLength: number): string {
  const used = new Set(taken.map((item) => item.trim().normalize('NFC').toLocaleLowerCase('fr')));
  const fits = (candidate: string) => !used.has(candidate.normalize('NFC').toLocaleLowerCase('fr'));
  if (fits(title)) return title;
  for (let n = 2; ; n++) {
    const suffix = ` ${n}`;
    const candidate = `${title.slice(0, maxLength - suffix.length).trimEnd()}${suffix}`;
    if (fits(candidate)) return candidate;
  }
}
