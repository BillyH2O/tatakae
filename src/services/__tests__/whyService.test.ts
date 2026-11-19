/** @jest-environment node */
import { PRODUCT } from '../../config/product';
import { DuplicateNameError, LimitReachedError } from '../../db/errors';
import { listWhyDomains } from '../../db/repositories';
import { findSkillTreeTemplate } from '../../domain/skillTreeTemplates';
import { createMigratedDb, T0 } from '../../test/factories';
import { createSequentialIds } from '../../test/fakeClock';
import type { Clock } from '../clock';
import { dataEvents } from '../dataEvents';
import {
  addWhyDomain,
  addWhyObjective,
  addWhyStep,
  applySkillTreeTemplate,
  createWhyStep,
  removeWhyDomain,
  reorderWhyDomainList,
  saveWhyObjective,
  toggleWhyStep,
  updateWhyDomainLook,
  WHY_DOMAIN_DEFAULT_ICON,
} from '../whyService';

const clock: Clock = { now: () => T0 };
const color = PRODUCT.categories.colorPalette[0] ?? PRODUCT.habits.defaultColor;

describe('why goals', () => {
  it('stores a domain, checks a step, and deletes the tree', async () => {
    const db = await createMigratedDb();
    const ids = createSequentialIds('why');
    const topics: string[] = [];
    const stop = dataEvents.subscribe((emitted) => topics.push(...emitted));
    try {
      await addWhyDomain(db, clock, ids, '  Health ', color);
      const domain = (await listWhyDomains(db))[0];
      if (!domain) throw new Error('missing domain');
      expect(domain.name).toBe('Health');
      expect(domain.color).toBe(color);

      await addWhyObjective(db, clock, ids, domain.id, 'Run a 10k');
      const objective = (await listWhyDomains(db))[0]?.objectives[0];
      if (!objective) throw new Error('missing objective');
      // No look picked: the card falls back to the flag, the category color and a wallpaper.
      expect([objective.icon, objective.color, objective.image]).toEqual([null, null, null]);
      await addWhyObjective(db, clock, ids, domain.id, 'Swim', { icon: 'swim', color: '#3FA7FF', image: 'lib:03' });
      const styled = (await listWhyDomains(db))[0]?.objectives.find((item) => item.title === 'Swim');
      expect([styled?.icon, styled?.color, styled?.image]).toEqual(['swim', '#3FA7FF', 'lib:03']);
      await addWhyStep(db, clock, ids, objective.id, 'Buy shoes');
      await addWhyStep(db, clock, ids, objective.id, 'First 5k');
      const step = (await listWhyDomains(db))[0]?.objectives[0]?.steps[0];
      if (!step) throw new Error('missing step');
      await toggleWhyStep(db, clock, step.id, true);

      const saved = (await listWhyDomains(db))[0]?.objectives[0];
      expect(saved?.steps.map((item) => [item.title, item.done])).toEqual([
        ['Buy shoes', true],
        ['First 5k', false],
      ]);

      await removeWhyDomain(db, domain.id);
      expect(await listWhyDomains(db)).toEqual([]);
      const leftover = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM why_steps');
      expect(leftover?.n).toBe(0);
      expect(topics.length).toBeGreaterThan(0);
      expect(topics.every((topic) => topic === 'why')).toBe(true);
    } finally {
      stop();
    }
  });

  it('rejects a duplicate domain name and a duplicate objective in the same domain', async () => {
    const db = await createMigratedDb();
    const ids = createSequentialIds('why');
    await addWhyDomain(db, clock, ids, 'Santé', color);
    await expect(addWhyDomain(db, clock, ids, 'santé', color)).rejects.toBeInstanceOf(DuplicateNameError);
    const domain = (await listWhyDomains(db))[0];
    if (!domain) throw new Error('missing domain');
    await addWhyObjective(db, clock, ids, domain.id, 'Sleep');
    await expect(addWhyObjective(db, clock, ids, domain.id, 'SLEEP')).rejects.toBeInstanceOf(DuplicateNameError);

    await addWhyDomain(db, clock, ids, 'Craft', color);
    const other = (await listWhyDomains(db)).find((item) => item.name === 'Craft');
    if (!other) throw new Error('missing craft');
    await expect(addWhyObjective(db, clock, ids, other.id, 'Sleep')).resolves.toBeUndefined();
  });

  it('edits an objective as a whole and moves it to another category, checking that category', async () => {
    const db = await createMigratedDb();
    const ids = createSequentialIds('why');
    await addWhyDomain(db, clock, ids, 'Health', color);
    await addWhyDomain(db, clock, ids, 'Craft', color);
    const [health, craft] = await listWhyDomains(db);
    if (!health || !craft) throw new Error('missing domains');
    await addWhyObjective(db, clock, ids, health.id, 'Sleep');
    await addWhyObjective(db, clock, ids, craft.id, 'Pottery');
    const sleep = (await listWhyDomains(db))[0]?.objectives[0];
    if (!sleep) throw new Error('missing objective');

    // Same name already in the target category: refused, nothing moves.
    await expect(
      saveWhyObjective(db, clock, sleep.id, {
        title: 'pottery',
        domainId: craft.id,
        icon: null,
        color: null,
        image: null,
      }),
    ).rejects.toBeInstanceOf(DuplicateNameError);

    await saveWhyObjective(db, clock, sleep.id, {
      title: ' Sleep 8h ',
      domainId: craft.id,
      icon: 'sleep',
      color: '#3FA7FF',
      image: 'lib:02',
    });
    const after = await listWhyDomains(db);
    expect(after.find((item) => item.id === health.id)?.objectives).toEqual([]);
    const moved = after.find((item) => item.id === craft.id)?.objectives.find((item) => item.id === sleep.id);
    expect([moved?.title, moved?.icon, moved?.color, moved?.image]).toEqual(['Sleep 8h', 'sleep', '#3FA7FF', 'lib:02']);
  });

  it('creates a step with description, resources and sub-tasks, and rolls back on bad content', async () => {
    const db = await createMigratedDb();
    const ids = createSequentialIds('why');
    await addWhyDomain(db, clock, ids, 'Studies', color);
    const domain = (await listWhyDomains(db))[0];
    if (!domain) throw new Error('missing domain');
    await addWhyObjective(db, clock, ids, domain.id, 'Learn Japanese');
    const objective = (await listWhyDomains(db))[0]?.objectives[0];
    if (!objective) throw new Error('missing objective');

    await createWhyStep(db, clock, ids, objective.id, {
      title: ' Common greetings ',
      icon: 'school',
      detail: 'Learn the basics',
      resources: [{ id: 'r1', label: 'Video', url: 'https://example.com', kind: 'video' }],
      subtasks: [{ id: 's1', title: 'Read the sheet', done: false }],
    });
    const step = (await listWhyDomains(db))[0]?.objectives[0]?.steps[0];
    expect(step?.title).toBe('Common greetings');
    expect(step?.icon).toBe('school');
    expect(step?.detail).toBe('Learn the basics');
    expect(step?.resources.map((item) => item.label)).toEqual(['Video']);
    expect(step?.subtasks.map((item) => item.title)).toEqual(['Read the sheet']);

    await expect(
      createWhyStep(db, clock, ids, objective.id, {
        title: 'Broken',
        icon: '',
        detail: '',
        resources: [{ id: 'r2', label: '', url: '', kind: 'link' }],
        subtasks: [],
      }),
    ).rejects.toBeDefined();
    expect((await listWhyDomains(db))[0]?.objectives[0]?.steps).toHaveLength(1);
  });

  it('stops at the domain cap', async () => {
    const db = await createMigratedDb();
    const ids = createSequentialIds('why');
    for (let index = 0; index < PRODUCT.why.maxDomains; index += 1) {
      await addWhyDomain(db, clock, ids, `Area ${index}`, color);
    }
    await expect(addWhyDomain(db, clock, ids, 'One more', color)).rejects.toBeInstanceOf(LimitReachedError);
  });

  it('gives skill categories an icon and an order, like quest categories', async () => {
    const db = await createMigratedDb();
    const ids = createSequentialIds('look');
    const plain = await addWhyDomain(db, clock, ids, 'Health', color);
    const craft = await addWhyDomain(db, clock, ids, 'Craft', color, 'hammer');
    let domains = await listWhyDomains(db);
    expect(domains.map((domain) => [domain.name, domain.icon])).toEqual([
      ['Health', WHY_DOMAIN_DEFAULT_ICON],
      ['Craft', 'hammer'],
    ]);

    await updateWhyDomainLook(db, clock, plain, { name: ' Body ', icon: 'run', color });
    await reorderWhyDomainList(db, clock, [craft, plain]);
    domains = await listWhyDomains(db);
    expect(domains.map((domain) => [domain.name, domain.icon])).toEqual([
      ['Craft', 'hammer'],
      ['Body', 'run'],
    ]);
  });
});

describe('skill tree templates', () => {
  it('creates the category, objective, steps and sub-tasks, then reuses the category', async () => {
    const db = await createMigratedDb();
    const ids = createSequentialIds('tpl');
    const template = findSkillTreeTemplate('python');
    if (!template) throw new Error('missing template');

    const first = await applySkillTreeTemplate(db, clock, ids, template);
    const second = await applySkillTreeTemplate(db, clock, ids, template);

    const domains = await listWhyDomains(db);
    expect(domains.map((domain) => [domain.name, domain.icon])).toEqual([['Programming', 'code-tags']]);
    const objectives = domains[0]?.objectives ?? [];
    expect(objectives.map((objective) => [objective.id, objective.title])).toEqual([
      [first, 'Learn Python'],
      [second, 'Learn Python 2'],
    ]);
    const steps = objectives[0]?.steps ?? [];
    expect(steps.map((step) => step.title)).toEqual(template.steps.map((step) => step.title));
    expect(steps[0]?.icon).toBe(template.steps[0]?.icon);
    expect(steps[0]?.detail).toBe(template.steps[0]?.detail);
    expect(steps[0]?.subtasks.map((subtask) => [subtask.title, subtask.done])).toEqual(
      template.steps[0]?.subtasks.map((title) => [title, false]),
    );
  });

  it('adds the tree to an existing category with the same name, whatever its case', async () => {
    const db = await createMigratedDb();
    const ids = createSequentialIds('tpl');
    await addWhyDomain(db, clock, ids, 'fitness', color);
    const template = findSkillTreeTemplate('run-10k');
    if (!template) throw new Error('missing template');

    await applySkillTreeTemplate(db, clock, ids, template);

    const domains = await listWhyDomains(db);
    expect(domains).toHaveLength(1);
    expect(domains[0]?.objectives.map((objective) => objective.title)).toEqual(['Run your first 10k']);
  });

  it('leaves nothing behind when the category limit is reached', async () => {
    const db = await createMigratedDb();
    const ids = createSequentialIds('tpl');
    for (let index = 0; index < PRODUCT.why.maxDomains; index++) {
      await addWhyDomain(db, clock, ids, `Domain ${index}`, color);
    }
    const template = findSkillTreeTemplate('guitar');
    if (!template) throw new Error('missing template');

    await expect(applySkillTreeTemplate(db, clock, ids, template)).rejects.toBeInstanceOf(LimitReachedError);
    const count = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM why_objectives');
    expect(count?.n).toBe(0);
  });
});
