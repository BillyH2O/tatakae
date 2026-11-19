import { PRODUCT } from '../../config/product';
import {
  insertWhyDomain,
  insertWhyObjective,
  insertWhyStep,
  setWhyStepDone,
  upsertJournalDay,
} from '../../db/repositories';
import type { SqlDb } from '../../db/SqlDb';
import { localInstant } from '../../domain/demoData';
import { chance, pick, randInt, type Rng } from '../../domain/random';
import { addDays } from '../../domain/time/localDate';
import { JOURNAL_MOODS, JOURNAL_THEMES, type JournalDraft, type LocalDate } from '../../domain/types';
import type { IdGenerator } from '../ids';

/** Days of journal history before today. Today stays empty, so the "Today" card asks for an entry. */
const JOURNAL_DAYS = 21;

const IDEAS = [
  'Try a 25-minute block before checking messages.',
  'Prepare tomorrow’s first task the evening before.',
  'Group small errands into one afternoon.',
  'Read ten pages right after lunch.',
];
const WENT_WELL = [
  'Finished the draft I had been postponing.',
  'Two deep focus sessions without the phone.',
  'Went for a run and felt clear afterwards.',
  'Helped a friend move and still kept my reading habit.',
];
const WENT_BADLY = [
  'Lost an hour scrolling after dinner.',
  'Started late and rushed the afternoon.',
  'Skipped the workout, too tired.',
  'Too many context switches in the morning.',
];
const TO_IMPROVE = [
  'Put the phone in another room during focus.',
  'Stop work at 19:00 to keep the evening free.',
  'Plan only three priorities for tomorrow.',
  'Go to bed before midnight.',
];

/** Journal entries on most of the last weeks, with moods that drift rather than jump. */
export async function seedDemoJournal(db: SqlDb, rng: Rng, today: LocalDate): Promise<void> {
  let mood = 3;
  for (let back = JOURNAL_DAYS; back >= 1; back -= 1) {
    if (!chance(rng, 0.75)) continue;
    const date = addDays(today, -back);
    mood = Math.min(JOURNAL_MOODS.length - 1, Math.max(0, mood + randInt(rng, -1, 1)));
    const full = chance(rng, 0.6);
    const draft: JournalDraft = {
      mood: JOURNAL_MOODS[mood] ?? 'okay',
      energy: randInt(rng, 1, 4) * PRODUCT.journal.energyStep,
      mainTheme: pick(rng, JOURNAL_THEMES),
      ideas: full && chance(rng, 0.5) ? pick(rng, IDEAS) : '',
      wentWell: pick(rng, WENT_WELL),
      wentBadly: full ? pick(rng, WENT_BADLY) : '',
      toImprove: full ? pick(rng, TO_IMPROVE) : '',
    };
    await upsertJournalDay(db, date, draft, localInstant(date, 21, 30));
  }
}

const COMPETENCE: readonly {
  name: string;
  icon: string;
  objectives: readonly { title: string; steps: readonly string[] }[];
}[] = [
  {
    name: 'Health',
    icon: 'run',
    objectives: [
      { title: 'Run a 10 km', steps: ['Buy running shoes', 'Run 3 km without stopping', 'Run 5 km', 'Run 8 km', 'Race a 10 km'] },
      { title: 'Sleep 7 hours a night', steps: ['Track bedtime for a week', 'No screens after 23:00', 'Keep the rhythm a month'] },
    ],
  },
  {
    name: 'Studies',
    icon: 'school-outline',
    objectives: [
      { title: 'Pass the certification', steps: ['Read the official guide', 'Finish the online course', 'Two mock exams', 'Book the exam'] },
      { title: 'Learn Japanese basics', steps: ['Hiragana', 'Katakana', 'First 200 words', 'Simple conversation'] },
    ],
  },
  {
    name: 'Craft',
    icon: 'palette-outline',
    objectives: [
      { title: 'Draw every week', steps: ['Buy a sketchbook', 'Ten still-life sketches', 'First full illustration'] },
    ],
  },
];

/** Skill categories, objectives and steps, the earliest steps of each objective already done. */
export async function seedDemoCompetence(db: SqlDb, rng: Rng, newId: IdGenerator, nowMs: number): Promise<void> {
  const colors = PRODUCT.categories.colorPalette;
  for (const [domainIndex, domain] of COMPETENCE.entries()) {
    const domainId = newId();
    await insertWhyDomain(
      db,
      { id: domainId, name: domain.name, icon: domain.icon, color: colors[(domainIndex * 3) % colors.length] ?? colors[0]! },
      nowMs,
    );
    for (const objective of domain.objectives) {
      const objectiveId = newId();
      await insertWhyObjective(db, { id: objectiveId, domainId, title: objective.title }, nowMs);
      const done = randInt(rng, 0, objective.steps.length - 1);
      for (const [stepIndex, title] of objective.steps.entries()) {
        const stepId = newId();
        await insertWhyStep(db, { id: stepId, objectiveId, title }, nowMs);
        if (stepIndex < done) await setWhyStepDone(db, stepId, true, nowMs);
      }
    }
  }
}
