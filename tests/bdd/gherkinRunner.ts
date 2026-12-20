import fs from 'fs';
import { describe, it } from 'vitest';

export interface GherkinStep {
  keyword: 'Given' | 'When' | 'Then' | 'And' | 'But';
  text: string;
  docString?: string;
  table?: Record<string, string>[];
}

export interface GherkinScenario {
  name: string;
  steps: GherkinStep[];
}

export interface GherkinFeature {
  name: string;
  description: string[];
  scenarios: GherkinScenario[];
}

export function parseFeatureFile(filePath: string): GherkinFeature {
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split(/\r?\n/);

  let featureName = '';
  const description: string[] = [];
  const scenarios: GherkinScenario[] = [];
  let currentScenario: GherkinScenario | null = null;
  let currentStep: GherkinStep | null = null;
  let inDocString = false;
  let docStringLines: string[] = [];
  let pendingTableRows: string[][] = [];

  const flushTable = () => {
    if (pendingTableRows.length >= 2 && currentStep) {
      const headers = pendingTableRows[0];
      currentStep.table = pendingTableRows.slice(1).map((row) => {
        const obj: Record<string, string> = {};
        headers.forEach((h, i) => {
          obj[h] = row[i] ?? '';
        });
        return obj;
      });
    }
    pendingTableRows = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (trimmed === '"""') {
      if (inDocString) {
        if (currentStep) {
          currentStep.docString = docStringLines.join('\n');
        }
        inDocString = false;
        docStringLines = [];
      } else {
        inDocString = true;
        docStringLines = [];
      }
      continue;
    }

    if (inDocString) {
      docStringLines.push(rawLine);
      continue;
    }

    if (!trimmed || trimmed.startsWith('#')) {
      flushTable();
      continue;
    }

    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const cells = trimmed
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim());
      pendingTableRows.push(cells);
      continue;
    }

    flushTable();

    if (trimmed.startsWith('Feature:')) {
      featureName = trimmed.slice('Feature:'.length).trim();
      continue;
    }

    if (trimmed.startsWith('Scenario:')) {
      currentScenario = {
        name: trimmed.slice('Scenario:'.length).trim(),
        steps: [],
      };
      scenarios.push(currentScenario);
      currentStep = null;
      continue;
    }

    const stepMatch = trimmed.match(/^(Given|When|Then|And|But)\s+(.+)$/);
    if (stepMatch && currentScenario) {
      currentStep = {
        keyword: stepMatch[1] as GherkinStep['keyword'],
        text: stepMatch[2].trim(),
      };
      currentScenario.steps.push(currentStep);
      continue;
    }

    if (!currentScenario && featureName) {
      description.push(trimmed);
    }
  }

  flushTable();

  return { name: featureName, description, scenarios };
}

export type StepHandler<TWorld> = (
  world: TWorld,
  args: string[],
  step: GherkinStep
) => void | Promise<void>;

export interface StepDefinition<TWorld> {
  pattern: RegExp;
  handler: StepHandler<TWorld>;
}

export function defineStepRegistry<TWorld>() {
  const defs: StepDefinition<TWorld>[] = [];

  const register = (pattern: RegExp, handler: StepHandler<TWorld>) => {
    defs.push({ pattern, handler });
  };

  const runFeature = (filePath: string, createWorld: () => TWorld) => {
    const feature = parseFeatureFile(filePath);
    describe(`Feature: ${feature.name}`, () => {
      for (const scenario of feature.scenarios) {
        it(`Scenario: ${scenario.name}`, async () => {
          const world = createWorld();
          for (const step of scenario.steps) {
            const matched = defs.find((d) => d.pattern.test(step.text));
            if (!matched) {
              throw new Error(
                `Missing Gherkin step definition for: "${step.keyword} ${step.text}"`
              );
            }
            const m = step.text.match(matched.pattern)!;
            await matched.handler(world, m.slice(1), step);
          }
        });
      }
    });
  };

  return {
    Given: register,
    When: register,
    Then: register,
    runFeature,
  };
}
