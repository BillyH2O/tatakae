import { PRODUCT } from '../../config/product';
import { resolveWhyColor } from '../../domain/whyProgress';
import type {
  WhyDomain,
  WhyObjective,
  WhyStep,
  WhyStepResource,
  WhyStepResourceKind,
  WhyStepSubtask,
} from '../../domain/types';
import { DuplicateNameError, isUniqueConstraintError, LimitReachedError } from '../errors';
import type { SqlDb, SqlParam } from '../SqlDb';

/**
 * SQLite's NOCASE collation only folds ASCII, so the Unicode-aware uniqueness check lives here.
 * The unique index stays as an ASCII backstop.
 */
const normalizeName = (name: string) => name.trim().normalize('NFC').toLocaleLowerCase('fr');

interface WhyDomainRow {
  id: string;
  name: string;
  icon: string;
  color: string;
  sort_order: number;
}

interface WhyObjectiveRow {
  id: string;
  domain_id: string;
  title: string;
  icon: string | null;
  color: string | null;
  image: string | null;
  sort_order: number;
}

interface WhyStepRow {
  id: string;
  objective_id: string;
  title: string;
  icon: string;
  detail: string;
  done: number;
  sort_order: number;
}

interface WhyStepResourceRow {
  id: string;
  step_id: string;
  label: string;
  url: string;
  kind: WhyStepResourceKind;
  sort_order: number;
}

interface WhyStepSubtaskRow {
  id: string;
  step_id: string;
  title: string;
  done: number;
  sort_order: number;
}

async function nextSort(db: SqlDb, sql: string, params: readonly SqlParam[] = []): Promise<number> {
  const row = await db.get<{ next: number }>(sql, params);
  return row?.next ?? 0;
}

async function assertDomainNameAvailable(db: SqlDb, name: string, excludeId?: string): Promise<void> {
  const rows = await db.all<{ id: string; name: string }>('SELECT id, name FROM why_domains');
  const wanted = normalizeName(name);
  if (rows.some((row) => row.id !== excludeId && normalizeName(row.name) === wanted)) {
    throw new DuplicateNameError(name);
  }
}

async function assertObjectiveTitleAvailable(
  db: SqlDb,
  domainId: string,
  title: string,
  excludeId?: string,
): Promise<void> {
  const rows = await db.all<{ id: string; title: string }>(
    'SELECT id, title FROM why_objectives WHERE domain_id = ?',
    [domainId],
  );
  const wanted = normalizeName(title);
  if (rows.some((row) => row.id !== excludeId && normalizeName(row.title) === wanted)) {
    throw new DuplicateNameError(title);
  }
}

function mapResource(row: WhyStepResourceRow): WhyStepResource {
  return {
    id: row.id,
    stepId: row.step_id,
    label: row.label,
    url: row.url,
    kind: row.kind,
    sortOrder: row.sort_order,
  };
}

function mapSubtask(row: WhyStepSubtaskRow): WhyStepSubtask {
  return {
    id: row.id,
    stepId: row.step_id,
    title: row.title,
    done: row.done === 1,
    sortOrder: row.sort_order,
  };
}

function assemble(
  domains: WhyDomainRow[],
  objectives: WhyObjectiveRow[],
  steps: WhyStepRow[],
  resources: WhyStepResourceRow[],
  subtasks: WhyStepSubtaskRow[],
): WhyDomain[] {
  const resourcesByStep = new Map<string, WhyStepResource[]>();
  for (const row of resources) {
    const list = resourcesByStep.get(row.step_id) ?? [];
    list.push(mapResource(row));
    resourcesByStep.set(row.step_id, list);
  }
  const subtasksByStep = new Map<string, WhyStepSubtask[]>();
  for (const row of subtasks) {
    const list = subtasksByStep.get(row.step_id) ?? [];
    list.push(mapSubtask(row));
    subtasksByStep.set(row.step_id, list);
  }
  const stepsByObjective = new Map<string, WhyStep[]>();
  for (const step of steps) {
    const list = stepsByObjective.get(step.objective_id) ?? [];
    list.push({
      id: step.id,
      objectiveId: step.objective_id,
      title: step.title,
      icon: step.icon,
      detail: step.detail,
      done: step.done === 1,
      sortOrder: step.sort_order,
      resources: resourcesByStep.get(step.id) ?? [],
      subtasks: subtasksByStep.get(step.id) ?? [],
    });
    stepsByObjective.set(step.objective_id, list);
  }
  const objectivesByDomain = new Map<string, WhyObjective[]>();
  for (const objective of objectives) {
    const list = objectivesByDomain.get(objective.domain_id) ?? [];
    list.push({
      id: objective.id,
      domainId: objective.domain_id,
      title: objective.title,
      icon: objective.icon,
      color: objective.color,
      image: objective.image,
      sortOrder: objective.sort_order,
      steps: stepsByObjective.get(objective.id) ?? [],
    });
    objectivesByDomain.set(objective.domain_id, list);
  }
  return domains.map((domain) => ({
    id: domain.id,
    name: domain.name,
    icon: domain.icon,
    color: resolveWhyColor(domain.color),
    sortOrder: domain.sort_order,
    objectives: objectivesByDomain.get(domain.id) ?? [],
  }));
}

export async function listWhyDomains(db: SqlDb): Promise<WhyDomain[]> {
  const domains = await db.all<WhyDomainRow>(
    'SELECT id, name, icon, color, sort_order FROM why_domains ORDER BY sort_order, created_at',
  );
  const objectives = await db.all<WhyObjectiveRow>(
    'SELECT id, domain_id, title, icon, color, image, sort_order FROM why_objectives ORDER BY sort_order, created_at',
  );
  const steps = await db.all<WhyStepRow>(
    'SELECT id, objective_id, title, icon, detail, done, sort_order FROM why_steps ORDER BY sort_order, created_at',
  );
  const resources = await db.all<WhyStepResourceRow>(
    'SELECT id, step_id, label, url, kind, sort_order FROM why_step_resources ORDER BY sort_order, id',
  );
  const subtasks = await db.all<WhyStepSubtaskRow>(
    'SELECT id, step_id, title, done, sort_order FROM why_step_subtasks ORDER BY sort_order, id',
  );
  return assemble(domains, objectives, steps, resources, subtasks);
}

export function findWhyStepContext(
  domains: readonly WhyDomain[],
  stepId: string,
): { domain: WhyDomain; objective: WhyObjective; step: WhyStep } | null {
  for (const domain of domains) {
    for (const objective of domain.objectives) {
      const step = objective.steps.find((item) => item.id === stepId);
      if (step) return { domain, objective, step };
    }
  }
  return null;
}

export interface WhyStepContentPatch {
  title: string;
  icon: string;
  detail: string;
  resources: readonly {
    id: string;
    label: string;
    url: string;
    kind: WhyStepResourceKind;
  }[];
  subtasks: readonly {
    id: string;
    title: string;
    done: boolean;
  }[];
}

export async function insertWhyDomain(
  db: SqlDb,
  input: { id: string; name: string; icon: string; color: string },
  now: number,
): Promise<void> {
  const name = input.name.trim();
  await db.transaction(async (tx) => {
    const count = await tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM why_domains');
    if ((count?.n ?? 0) >= PRODUCT.why.maxDomains) throw new LimitReachedError();
    await assertDomainNameAvailable(tx, name);
    const sortOrder = await nextSort(tx, 'SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM why_domains');
    try {
      await tx.run(
        `INSERT INTO why_domains (id, name, icon, color, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [input.id, name, input.icon, input.color, sortOrder, now, now],
      );
    } catch (error) {
      if (isUniqueConstraintError(error)) throw new DuplicateNameError(name);
      throw error;
    }
  });
}

export async function updateWhyDomain(
  db: SqlDb,
  id: string,
  patch: { name?: string; icon?: string; color?: string },
  now: number,
): Promise<void> {
  await db.transaction(async (tx) => {
    const current = await tx.get<WhyDomainRow>(
      'SELECT id, name, icon, color, sort_order FROM why_domains WHERE id = ?',
      [id],
    );
    if (!current) throw new Error(`Unknown why domain ${id}`);
    const name = (patch.name ?? current.name).trim();
    await assertDomainNameAvailable(tx, name, id);
    try {
      await tx.run('UPDATE why_domains SET name = ?, icon = ?, color = ?, updated_at = ? WHERE id = ?', [
        name,
        patch.icon ?? current.icon,
        patch.color ?? current.color,
        now,
        id,
      ]);
    } catch (error) {
      if (isUniqueConstraintError(error)) throw new DuplicateNameError(name);
      throw error;
    }
  });
}

/** Rewrites the domain order from the given id list (first = 0). */
export async function reorderWhyDomains(db: SqlDb, orderedIds: readonly string[], now: number): Promise<void> {
  await db.transaction(async (tx) => {
    for (const [index, id] of orderedIds.entries()) {
      await tx.run('UPDATE why_domains SET sort_order = ?, updated_at = ? WHERE id = ?', [index, now, id]);
    }
  });
}

export async function deleteWhyDomain(db: SqlDb, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.run('DELETE FROM why_steps WHERE objective_id IN (SELECT id FROM why_objectives WHERE domain_id = ?)', [id]);
    await tx.run('DELETE FROM why_objectives WHERE domain_id = ?', [id]);
    await tx.run('DELETE FROM why_domains WHERE id = ?', [id]);
  });
}

export async function insertWhyObjective(
  db: SqlDb,
  input: { id: string; domainId: string; title: string; icon?: string | null; color?: string | null; image?: string | null },
  now: number,
): Promise<void> {
  const title = input.title.trim();
  await db.transaction(async (tx) => {
    const count = await tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM why_objectives WHERE domain_id = ?', [
      input.domainId,
    ]);
    if ((count?.n ?? 0) >= PRODUCT.why.maxObjectivesPerDomain) throw new LimitReachedError();
    await assertObjectiveTitleAvailable(tx, input.domainId, title);
    const sortOrder = await nextSort(
      tx,
      'SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM why_objectives WHERE domain_id = ?',
      [input.domainId],
    );
    try {
      await tx.run(
        `INSERT INTO why_objectives (id, domain_id, title, icon, color, image, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [input.id, input.domainId, title, input.icon ?? null, input.color ?? null, input.image ?? null, sortOrder, now, now],
      );
    } catch (error) {
      if (isUniqueConstraintError(error)) throw new DuplicateNameError(title);
      throw error;
    }
  });
}

export async function updateWhyObjective(db: SqlDb, id: string, title: string, now: number): Promise<void> {
  const next = title.trim();
  await db.transaction(async (tx) => {
    const current = await tx.get<{ id: string; domain_id: string }>(
      'SELECT id, domain_id FROM why_objectives WHERE id = ?',
      [id],
    );
    if (!current) throw new Error(`Unknown why objective ${id}`);
    await assertObjectiveTitleAvailable(tx, current.domain_id, next, id);
    try {
      await tx.run('UPDATE why_objectives SET title = ?, updated_at = ? WHERE id = ?', [next, now, id]);
    } catch (error) {
      if (isUniqueConstraintError(error)) throw new DuplicateNameError(next);
      throw error;
    }
  });
}

/**
 * Edits an objective as a whole: name, skill category, icon, color and image. Moving it to another
 * category checks that category's limit and name clash, like creating it there would.
 */
export async function updateWhyObjectiveDetails(
  db: SqlDb,
  id: string,
  patch: { title: string; domainId: string; icon: string | null; color: string | null; image: string | null },
  now: number,
): Promise<void> {
  const title = patch.title.trim();
  await db.transaction(async (tx) => {
    const current = await tx.get<{ id: string; domain_id: string }>(
      'SELECT id, domain_id FROM why_objectives WHERE id = ?',
      [id],
    );
    if (!current) throw new Error(`Unknown why objective ${id}`);
    if (patch.domainId !== current.domain_id) {
      const count = await tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM why_objectives WHERE domain_id = ?', [
        patch.domainId,
      ]);
      if ((count?.n ?? 0) >= PRODUCT.why.maxObjectivesPerDomain) throw new LimitReachedError();
    }
    await assertObjectiveTitleAvailable(tx, patch.domainId, title, id);
    try {
      await tx.run(
        'UPDATE why_objectives SET title = ?, domain_id = ?, icon = ?, color = ?, image = ?, updated_at = ? WHERE id = ?',
        [title, patch.domainId, patch.icon, patch.color, patch.image, now, id],
      );
    } catch (error) {
      if (isUniqueConstraintError(error)) throw new DuplicateNameError(title);
      throw error;
    }
  });
}

export async function deleteWhyObjective(db: SqlDb, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.run('DELETE FROM why_steps WHERE objective_id = ?', [id]);
    await tx.run('DELETE FROM why_objectives WHERE id = ?', [id]);
  });
}

export async function insertWhyStep(
  db: SqlDb,
  input: { id: string; objectiveId: string; title: string },
  now: number,
): Promise<void> {
  const title = input.title.trim();
  await db.transaction(async (tx) => {
    const count = await tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM why_steps WHERE objective_id = ?', [
      input.objectiveId,
    ]);
    if ((count?.n ?? 0) >= PRODUCT.why.maxStepsPerObjective) throw new LimitReachedError();
    const sortOrder = await nextSort(
      tx,
      'SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM why_steps WHERE objective_id = ?',
      [input.objectiveId],
    );
    await tx.run(
      `INSERT INTO why_steps (id, objective_id, title, icon, detail, done, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, '', '', 0, ?, ?, ?)`,
      [input.id, input.objectiveId, title, sortOrder, now, now],
    );
  });
}

export async function updateWhyStep(db: SqlDb, id: string, title: string, now: number): Promise<void> {
  await db.run('UPDATE why_steps SET title = ?, updated_at = ? WHERE id = ?', [title.trim(), now, id]);
}

export async function replaceWhyStepContent(db: SqlDb, id: string, patch: WhyStepContentPatch, now: number): Promise<void> {
  const detail = patch.detail.trim();
  if (detail.length > PRODUCT.why.maxStepDetailLength) throw new Error('Detail too long');
  if (patch.resources.length > PRODUCT.why.maxResourcesPerStep) throw new LimitReachedError();
  if (patch.subtasks.length > PRODUCT.why.maxSubtasksPerStep) throw new LimitReachedError();

  await db.transaction(async (tx) => {
    const current = await tx.get<{ id: string }>('SELECT id FROM why_steps WHERE id = ?', [id]);
    if (!current) throw new Error(`Unknown why step ${id}`);

    await tx.run('UPDATE why_steps SET title = ?, icon = ?, detail = ?, updated_at = ? WHERE id = ?', [
      patch.title.trim(),
      patch.icon.trim(),
      detail,
      now,
      id,
    ]);
    await tx.run('DELETE FROM why_step_resources WHERE step_id = ?', [id]);
    for (let index = 0; index < patch.resources.length; index++) {
      const resource = patch.resources[index];
      if (!resource) continue;
      await tx.run(
        `INSERT INTO why_step_resources (id, step_id, label, url, kind, sort_order)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [resource.id, id, resource.label.trim(), resource.url.trim(), resource.kind, index],
      );
    }
    await tx.run('DELETE FROM why_step_subtasks WHERE step_id = ?', [id]);
    for (let index = 0; index < patch.subtasks.length; index++) {
      const subtask = patch.subtasks[index];
      if (!subtask) continue;
      await tx.run(
        `INSERT INTO why_step_subtasks (id, step_id, title, done, sort_order)
         VALUES (?, ?, ?, ?, ?)`,
        [subtask.id, id, subtask.title.trim(), subtask.done ? 1 : 0, index],
      );
    }
  });
}

export async function setWhyStepDone(db: SqlDb, id: string, done: boolean, now: number): Promise<void> {
  await db.run('UPDATE why_steps SET done = ?, updated_at = ? WHERE id = ?', [done ? 1 : 0, now, id]);
}

export async function setWhySubtaskDone(db: SqlDb, id: string, done: boolean, now: number): Promise<void> {
  await db.run('UPDATE why_step_subtasks SET done = ? WHERE id = ?', [done ? 1 : 0, id]);
}

export async function deleteWhyStep(db: SqlDb, id: string): Promise<void> {
  await db.run('DELETE FROM why_steps WHERE id = ?', [id]);
}
