import * as FileSystem from 'expo-file-system/legacy';

import { PRODUCT } from '../config/product';
import {
  deleteWhyDomain,
  deleteWhyObjective,
  deleteWhyStep,
  insertWhyDomain,
  listWhyDomains,
  reorderWhyDomains,
  insertWhyObjective,
  insertWhyStep,
  replaceWhyStepContent,
  setWhyStepDone,
  setWhySubtaskDone,
  updateWhyDomain,
  updateWhyObjective,
  updateWhyObjectiveDetails,
  updateWhyStep,
} from '../db/repositories';
import type { SqlDb } from '../db/SqlDb';
import { skillTemplateDomain, type SkillTreeTemplate, uniqueObjectiveTitle } from '../domain/skillTreeTemplates';
import type { WhyStepResourceKind } from '../domain/types';
import { normalizeWhyLabel, resolveWhyColor } from '../domain/whyProgress';
import type { Clock } from './clock';
import { dataEvents } from './dataEvents';
import type { IdGenerator } from './ids';

export class InvalidWhyLabelError extends Error {
  constructor() {
    super('Invalid why label');
    this.name = 'InvalidWhyLabelError';
  }
}

/** Icon of a skill category created without one (and of every domain made before icons existed). */
export const WHY_DOMAIN_DEFAULT_ICON = 'shape-outline';

function label(value: string, maxLength: number): string {
  const next = normalizeWhyLabel(value, maxLength);
  if (!next) throw new InvalidWhyLabelError();
  return next;
}

function saved(): void {
  dataEvents.emit('why');
}

export async function addWhyDomain(
  db: SqlDb,
  clock: Clock,
  ids: IdGenerator,
  name: string,
  color: string,
  icon: string = WHY_DOMAIN_DEFAULT_ICON,
): Promise<string> {
  const id = ids();
  await insertWhyDomain(
    db,
    { id, name: label(name, PRODUCT.why.maxDomainNameLength), icon, color: resolveWhyColor(color) },
    clock.now(),
  );
  saved();
  return id;
}

export async function renameWhyDomain(db: SqlDb, clock: Clock, id: string, name: string): Promise<void> {
  await updateWhyDomain(db, id, { name: label(name, PRODUCT.why.maxDomainNameLength) }, clock.now());
  saved();
}

export async function recolorWhyDomain(db: SqlDb, clock: Clock, id: string, color: string): Promise<void> {
  await updateWhyDomain(db, id, { color: resolveWhyColor(color) }, clock.now());
  saved();
}

/** Name, icon and color in one write, from the shared category form. */
export async function updateWhyDomainLook(
  db: SqlDb,
  clock: Clock,
  id: string,
  look: { name: string; icon: string; color: string },
): Promise<void> {
  await updateWhyDomain(
    db,
    id,
    { name: label(look.name, PRODUCT.why.maxDomainNameLength), icon: look.icon, color: resolveWhyColor(look.color) },
    clock.now(),
  );
  saved();
}

export async function reorderWhyDomainList(db: SqlDb, clock: Clock, orderedIds: readonly string[]): Promise<void> {
  await reorderWhyDomains(db, orderedIds, clock.now());
  saved();
}

export async function removeWhyDomain(db: SqlDb, id: string): Promise<void> {
  await deleteWhyDomain(db, id);
  saved();
}

export async function addWhyObjective(
  db: SqlDb,
  clock: Clock,
  ids: IdGenerator,
  domainId: string,
  title: string,
  look: { icon?: string | null; color?: string | null; image?: string | null } = {},
): Promise<void> {
  await insertWhyObjective(
    db,
    { id: ids(), domainId, title: label(title, PRODUCT.why.maxObjectiveTitleLength), ...look },
    clock.now(),
  );
  saved();
}

/** Copies a picked photo into app storage, so an objective image never points at a temporary file. */
export async function copyObjectiveImageToDocuments(sourceUri: string, ids: IdGenerator): Promise<string> {
  const base = FileSystem.documentDirectory;
  if (!base) return sourceUri;
  const dir = `${base}objectives/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  const dest = `${dir}${ids()}.jpg`;
  await FileSystem.copyAsync({ from: sourceUri, to: dest });
  return dest;
}

/** Saves the objective edit page: name, category, icon, color and image together. */
export async function saveWhyObjective(
  db: SqlDb,
  clock: Clock,
  id: string,
  patch: { title: string; domainId: string; icon: string | null; color: string | null; image: string | null },
): Promise<void> {
  await updateWhyObjectiveDetails(
    db,
    id,
    { ...patch, title: label(patch.title, PRODUCT.why.maxObjectiveTitleLength) },
    clock.now(),
  );
  saved();
}

export async function renameWhyObjective(db: SqlDb, clock: Clock, id: string, title: string): Promise<void> {
  await updateWhyObjective(db, id, label(title, PRODUCT.why.maxObjectiveTitleLength), clock.now());
  saved();
}

export async function removeWhyObjective(db: SqlDb, id: string): Promise<void> {
  await deleteWhyObjective(db, id);
  saved();
}

export async function addWhyStep(
  db: SqlDb,
  clock: Clock,
  ids: IdGenerator,
  objectiveId: string,
  title: string,
): Promise<void> {
  await insertWhyStep(db, { id: ids(), objectiveId, title: label(title, PRODUCT.why.maxStepTitleLength) }, clock.now());
  saved();
}

export async function renameWhyStep(db: SqlDb, clock: Clock, id: string, title: string): Promise<void> {
  await updateWhyStep(db, id, label(title, PRODUCT.why.maxStepTitleLength), clock.now());
  saved();
}

export async function toggleWhyStep(db: SqlDb, clock: Clock, id: string, done: boolean): Promise<void> {
  await setWhyStepDone(db, id, done, clock.now());
  saved();
}

export async function removeWhyStep(db: SqlDb, id: string): Promise<void> {
  await deleteWhyStep(db, id);
  saved();
}

export interface WhyStepContentInput {
  title: string;
  icon: string;
  detail: string;
  resources: readonly { id: string; label: string; url: string; kind: WhyStepResourceKind }[];
  subtasks: readonly { id: string; title: string; done: boolean }[];
}

function stepIcon(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length > 60) throw new InvalidWhyLabelError();
  return trimmed;
}

function optionalDetail(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length > PRODUCT.why.maxStepDetailLength) throw new InvalidWhyLabelError();
  return trimmed;
}

function resourceLabel(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > PRODUCT.why.maxResourceLabelLength) throw new InvalidWhyLabelError();
  return trimmed;
}

function resourceUrl(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > PRODUCT.why.maxResourceUrlLength) throw new InvalidWhyLabelError();
  return trimmed;
}

export async function saveWhyStepContent(
  db: SqlDb,
  clock: Clock,
  stepId: string,
  input: WhyStepContentInput,
): Promise<void> {
  await replaceWhyStepContent(
    db,
    stepId,
    {
      title: label(input.title, PRODUCT.why.maxStepTitleLength),
      icon: stepIcon(input.icon),
      detail: optionalDetail(input.detail),
      resources: input.resources.map((resource) => ({
        id: resource.id,
        label: resourceLabel(resource.label),
        url: resourceUrl(resource.url),
        kind: resource.kind,
      })),
      subtasks: input.subtasks.map((subtask) => ({
        id: subtask.id,
        title: label(subtask.title, PRODUCT.why.maxSubtaskTitleLength),
        done: subtask.done,
      })),
    },
    clock.now(),
  );
  saved();
}

/** Adds a step with its description, resources and sub-tasks; the step is removed again if the content is rejected. */
export async function createWhyStep(
  db: SqlDb,
  clock: Clock,
  ids: IdGenerator,
  objectiveId: string,
  input: WhyStepContentInput,
): Promise<string> {
  const id = ids();
  await insertWhyStep(db, { id, objectiveId, title: label(input.title, PRODUCT.why.maxStepTitleLength) }, clock.now());
  try {
    await saveWhyStepContent(db, clock, id, input);
  } catch (caught) {
    await deleteWhyStep(db, id);
    throw caught;
  }
  return id;
}

export async function toggleWhySubtask(db: SqlDb, clock: Clock, id: string, done: boolean): Promise<void> {
  await setWhySubtaskDone(db, id, done, clock.now());
  saved();
}

/**
 * Builds a ready-made skill tree: reuses the skill category with the template's category name (or
 * creates it), then adds the objective with every step and sub-task unchecked. A clashing title gets
 * a number. Anything created is removed again when a later write fails. Returns the objective id.
 */
export async function applySkillTreeTemplate(
  db: SqlDb,
  clock: Clock,
  ids: IdGenerator,
  template: SkillTreeTemplate,
): Promise<string> {
  const look = skillTemplateDomain(template.domainId);
  if (!look) throw new Error(`Unknown skill template domain ${template.domainId}`);
  const key = (value: string) => value.trim().normalize('NFC').toLocaleLowerCase('fr');
  const existing = (await listWhyDomains(db)).find((domain) => key(domain.name) === key(look.name));

  let createdDomainId: string | null = null;
  const domainId = existing?.id ?? ids();
  if (!existing) {
    await insertWhyDomain(db, { id: domainId, name: look.name, icon: look.icon, color: resolveWhyColor(look.color) }, clock.now());
    createdDomainId = domainId;
  }

  const objectiveId = ids();
  try {
    const title = uniqueObjectiveTitle(
      template.title,
      existing?.objectives.map((objective) => objective.title) ?? [],
      PRODUCT.why.maxObjectiveTitleLength,
    );
    await insertWhyObjective(db, { id: objectiveId, domainId, title }, clock.now());
    for (const step of template.steps) {
      const stepId = ids();
      await insertWhyStep(db, { id: stepId, objectiveId, title: step.title }, clock.now());
      await replaceWhyStepContent(
        db,
        stepId,
        {
          title: step.title,
          icon: step.icon,
          detail: step.detail,
          resources: [],
          subtasks: step.subtasks.map((subtask) => ({ id: ids(), title: subtask, done: false })),
        },
        clock.now(),
      );
    }
  } catch (caught) {
    if (createdDomainId) await deleteWhyDomain(db, createdDomainId);
    else await deleteWhyObjective(db, objectiveId);
    throw caught;
  }
  saved();
  return objectiveId;
}
