import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import { PRODUCT } from '../../config/product';
import {
  SKILL_TEMPLATE_DOMAINS,
  SKILL_TREE_TEMPLATES,
  skillTemplateDomain,
  uniqueObjectiveTitle,
} from '../skillTreeTemplates';

const glyphs = MaterialCommunityIcons.glyphMap as Record<string, number>;
const caps = PRODUCT.why;

describe('skill tree templates', () => {
  it('covers several categories with unique ids', () => {
    const ids = SKILL_TREE_TEMPLATES.map((template) => template.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(SKILL_TEMPLATE_DOMAINS.map((domain) => domain.id)).size).toBe(SKILL_TEMPLATE_DOMAINS.length);
    for (const domain of SKILL_TEMPLATE_DOMAINS) {
      expect(SKILL_TREE_TEMPLATES.some((template) => template.domainId === domain.id)).toBe(true);
    }
  });

  it('fits the category caps, palette and icon font', () => {
    expect(SKILL_TEMPLATE_DOMAINS.length).toBeLessThanOrEqual(caps.maxDomains);
    for (const domain of SKILL_TEMPLATE_DOMAINS) {
      expect(domain.name.length).toBeLessThanOrEqual(caps.maxDomainNameLength);
      expect(PRODUCT.categories.colorPalette).toContain(domain.color);
      expect(domain.icon in glyphs).toBe(true);
    }
  });

  it('fits the objective, step and sub-task caps with real icons', () => {
    for (const template of SKILL_TREE_TEMPLATES) {
      expect(skillTemplateDomain(template.domainId)).toBeDefined();
      expect(template.title.length).toBeLessThanOrEqual(caps.maxObjectiveTitleLength);
      expect(template.steps.length).toBeGreaterThan(0);
      expect(template.steps.length).toBeLessThanOrEqual(caps.maxStepsPerObjective);
      for (const step of template.steps) {
        expect(step.title.length).toBeLessThanOrEqual(caps.maxStepTitleLength);
        expect(step.detail.length).toBeLessThanOrEqual(caps.maxStepDetailLength);
        expect(step.subtasks.length).toBeLessThanOrEqual(caps.maxSubtasksPerStep);
        expect([template.id, step.icon, step.icon in glyphs]).toEqual([template.id, step.icon, true]);
        for (const subtask of step.subtasks) expect(subtask.length).toBeLessThanOrEqual(caps.maxSubtaskTitleLength);
      }
      expect(new Set(template.steps.map((step) => step.title)).size).toBe(template.steps.length);
    }
  });

  it('numbers a title already used in the category', () => {
    expect(uniqueObjectiveTitle('Learn Python', [], 80)).toBe('Learn Python');
    expect(uniqueObjectiveTitle('Learn Python', ['learn python'], 80)).toBe('Learn Python 2');
    expect(uniqueObjectiveTitle('Learn Python', ['Learn Python', 'Learn Python 2'], 80)).toBe('Learn Python 3');
    expect(uniqueObjectiveTitle('abcdef', ['abcdef'], 6)).toBe('abcd 2');
  });
});
