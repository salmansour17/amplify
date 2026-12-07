import type { PlanFinding, StrategyPlan } from '@amplify/shared';
import type { BrandContext } from '../brand-context.js';

// Guardrails for the monthly plan (P1-09 "plan passes guardrails; dates have sources"). Each
// finding is shown with the plan; a plan with findings can still be edited, never hidden.

const NUMBER = /\p{N}+(?:[.,]\p{N}+)*/gu;
const digitsOf = (text: string) => [...text.matchAll(NUMBER)].map((match) => match[0]);

const isUrl = (value: string | null) => {
  if (!value) return false;
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

/**
 * Checks a plan against the brand context for `month` (YYYY-MM): every key date inside the month
 * and with a source URL; no number in a goal, KPI or target unless a checked fact holds it (or
 * it is the plan's year); pillars only name audiences the brand has.
 */
export function checkPlan(plan: StrategyPlan, context: BrandContext, month: string): PlanFinding[] {
  const findings: PlanFinding[] = [];
  const year = month.slice(0, 4);
  const allowed = new Set([year, ...context.facts.flatMap((fact) => digitsOf(fact.value))]);

  plan.keyDates.forEach((day, index) => {
    if (!isUrl(day.source)) {
      findings.push({
        rule: 'unsourced_date',
        path: `keyDates.${String(index)}`,
        detail: day.name,
      });
    }
    if (!day.date.startsWith(`${month}-`)) {
      findings.push({
        rule: 'date_outside_month',
        path: `keyDates.${String(index)}`,
        detail: day.date,
      });
    }
  });

  plan.goals.forEach((goal, index) => {
    for (const [field, text] of [
      ['goal', goal.goal],
      ['kpi', goal.kpi],
      ['target', goal.target ?? ''],
    ] as const) {
      for (const number of digitsOf(text)) {
        if (!allowed.has(number)) {
          findings.push({
            rule: 'unbacked_number',
            path: `goals.${String(index)}.${field}`,
            detail: number,
          });
        }
      }
    }
  });

  const audiences = new Set(context.audiences.map((audience) => audience.name));
  plan.pillars.forEach((pillar, index) => {
    for (const name of pillar.audiences) {
      if (!audiences.has(name)) {
        findings.push({ rule: 'unknown_audience', path: `pillars.${String(index)}`, detail: name });
      }
    }
  });
  return findings;
}
