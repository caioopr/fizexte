// A countdown's plan: `rounds` sessions of `minutes` each, with `restMinutes` between them.
export const PLAN_LIMITS = { minutes: 720, rounds: 12, restMinutes: 120 };
export const DEFAULT_REST_MINUTES = 5;

const NAMES = ['minutes', 'rounds', 'restMinutes'];

/** The plan entered in planFields(); an empty field becomes NaN, which validation rejects. */
export const readPlan = (data) => Object.fromEntries(NAMES.map((name) => {
  const text = data.get(name);
  return [name, text === '' ? NaN : Math.round(Number(text))];
}));

/** Focus time plus the rests between sessions, in seconds. */
export const planTotalSeconds = ({ minutes, rounds, restMinutes }) => (rounds * minutes + (rounds - 1) * restMinutes) * 60;

/** Shows only the plan fields that apply: none unless `isCountdown()`, and the rest only for two or more sessions. */
export function bindPlanFields(form, isCountdown = () => true) {
  const rounds = form.elements.namedItem('rounds');
  const sync = () => {
    form.querySelectorAll('[data-plan]').forEach((label) => {
      label.hidden = !isCountdown() || (label.dataset.plan === 'restMinutes' && !(Number(rounds.value) > 1));
    });
  };
  rounds.addEventListener('input', sync);
  form.elements.namedItem('mode')?.addEventListener('change', sync);
  sync();
}
