import { t } from '../../lib/i18n.js';
import { DEFAULT_REST_MINUTES, PLAN_LIMITS } from '../../lib/plan.js';

/** "50 min" or "3 × 50 min". */
export const planLabel = ({ minutes, rounds }) => (rounds > 1 ? t('plan.series', { rounds, minutes }) : t('plan.single', { minutes }));

/** "5 min rest" or "no rest"; empty for a single session. */
export const restLabel = ({ rounds, restMinutes }) => {
  if (rounds <= 1) return '';
  return restMinutes ? t('plan.rest', { minutes: restMinutes }) : t('plan.noRest');
};

const field = (name, label, min, value) => `<label class="plan-field" data-plan="${name}">${label}
  <input name="${name}" type="number" min="${min}" max="${PLAN_LIMITS[name]}" value="${value}"></label>`;

/** Length, number of sessions and rest, for a countdown. Read them back with readPlan(). */
export const planFields = (plan) => field('minutes', t('plan.form.minutes'), 1, plan?.minutes || 25)
  + field('rounds', t('plan.form.rounds'), 1, plan?.rounds ?? 1)
  + field('restMinutes', t('plan.form.rest'), 0, plan?.restMinutes ?? DEFAULT_REST_MINUTES);

/** Session dots of a series: finished, current, still to come. */
export const roundDots = ({ done, current, rounds }) => `<span class="rounds">${Array.from({ length: rounds }, (_, i) => {
  if (i < done) return '<i class="done"></i>';
  return i + 1 === current ? '<i class="current"></i>' : '<i></i>';
}).join('')}</span>`;
