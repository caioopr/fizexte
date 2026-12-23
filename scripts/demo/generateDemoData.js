'use strict';
// Builds a realistic, repeatable demo data set (types, subtypes, timers, ~4 months of sessions with tasks, a task list).

const DAYS = 120;
const MINUTE = 60 * 1000;

/* ───────── deterministic randomness (same demo every time) ───────── */
function createRandom(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    chance: (p) => next() < p,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (items) => items[Math.floor(next() * items.length)],
    weighted: (items) => {
      const total = items.reduce((sum, [, weight]) => sum + weight, 0);
      let roll = next() * total;
      for (const [item, weight] of items) if ((roll -= weight) < 0) return item;
      return items[items.length - 1][0];
    },
    sample: (items, count) => [...items].sort(() => next() - 0.5).slice(0, count),
  };
}

/* ───────── catalogue ───────── */
const TYPES = [
  { id: 'demo-study', name: 'Study', color: '#3a7d44', parentId: null },
  { id: 'demo-study-cyber', name: 'Cybersecurity', color: '#2b5e33', parentId: 'demo-study' },
  { id: 'demo-study-math', name: 'Math', color: '#6aa84f', parentId: 'demo-study' },
  { id: 'demo-study-lang', name: 'Languages', color: '#4e9a6a', parentId: 'demo-study' },
  { id: 'demo-work', name: 'Work', color: '#2f6db5', parentId: null },
  { id: 'demo-work-code', name: 'Coding', color: '#24558c', parentId: 'demo-work' },
  { id: 'demo-work-meet', name: 'Meetings', color: '#6b93c9', parentId: 'demo-work' },
  { id: 'demo-work-write', name: 'Writing', color: '#3f7fbf', parentId: 'demo-work' },
  { id: 'demo-reading', name: 'Reading', color: '#d9822b', parentId: null },
  { id: 'demo-reading-fiction', name: 'Fiction', color: '#b5651d', parentId: 'demo-reading' },
  { id: 'demo-reading-nonfiction', name: 'Non-fiction', color: '#e8a050', parentId: 'demo-reading' },
  { id: 'demo-exercise', name: 'Exercise', color: '#c2412d', parentId: null },
];

// weekday/weekend weights control how often each timer is used
const TIMERS = [
  { id: 'demo-t-pomodoro', name: 'Pomodoro', typeIds: ['demo-study'], mode: 'countdown', minutes: 25, rounds: 3, restMinutes: 5, weekday: 3, weekend: 2,
    tasks: ['Review lecture notes', 'Summarise chapter 4', 'Flashcards: 30 cards', 'Practice exam questions', 'Clean up notes', 'Watch lecture recording'] },
  { id: 'demo-t-cyber', name: 'Cyber lab', typeIds: ['demo-study-cyber'], mode: 'countdown', minutes: 50, rounds: 2, restMinutes: 10, weekday: 3, weekend: 3,
    tasks: ['Nmap scan of lab network', 'Read OWASP Top 10: injection', 'TryHackMe room', 'Write up findings', 'Wireshark capture analysis', 'Configure firewall rules', 'Study TLS handshake', 'Practice privilege escalation'] },
  { id: 'demo-t-math', name: 'Math drills', typeIds: ['demo-study-math'], mode: 'countdown', minutes: 30, weekday: 2, weekend: 1,
    tasks: ['Linear algebra: eigenvalues', '10 probability exercises', 'Review proofs', 'Calculus problem set', 'Discrete math: graphs'] },
  { id: 'demo-t-deep', name: 'Deep work', typeIds: ['demo-work-code'], mode: 'countdown', minutes: 90, weekday: 5, weekend: 0.3,
    tasks: ['Fix login bug', 'Write unit tests', 'Refactor API client', 'Code review for PR', 'Implement search endpoint', 'Update dependencies', 'Profile slow query'] },
  { id: 'demo-t-meet', name: 'Meetings', typeIds: ['demo-work-meet'], mode: 'stopwatch', minutes: 0, weekday: 3, weekend: 0,
    tasks: ['Daily stand-up', 'Sprint planning', '1:1 with manager', 'Design review', 'Share status update'] },
  { id: 'demo-t-docs', name: 'Docs & English', typeIds: ['demo-work-write', 'demo-study-lang'], mode: 'countdown', minutes: 45, weekday: 2, weekend: 0.5,
    tasks: ['Write README section', 'Draft blog post', 'Proofread design doc', 'Vocabulary: 20 words', 'Write release notes'] },
  { id: 'demo-t-research', name: 'Research reading', typeIds: ['demo-reading-nonfiction', 'demo-study-cyber'], mode: 'countdown', minutes: 40, weekday: 1, weekend: 2,
    tasks: ['Read paper on side channels', 'Take notes on threat modeling', 'Read Krebs on Security article', 'Highlight key ideas'] },
  { id: 'demo-t-novel', name: 'Evening reading', typeIds: ['demo-reading-fiction'], mode: 'stopwatch', minutes: 0, weekday: 1.5, weekend: 3,
    tasks: ['Finish chapter', 'Read 30 pages', 'Start new book'] },
  { id: 'demo-t-yoga', name: 'Yoga', typeIds: ['demo-exercise'], mode: 'countdown', minutes: 20, weekday: 1, weekend: 2,
    tasks: ['Sun salutations', 'Stretching routine', 'Breathing exercise'] },
];

// the task list: kept for later, newest last
const TASK_LIST = [
  ['Renew library card', true], ['Compare note-taking apps', true], ['Book a physio appointment', false],
  ['Read chapter 7: public-key cryptography', false], ['Set up a home lab VM', false], ['Prepare slides for the team demo', false],
  ['Finish SQL injection lab', false], ['Outline the article on password managers', false], ['Plan next month\'s study schedule', false],
];

/* ───────── generation ───────── */
function typeLabel(id) {
  const type = TYPES.find((t) => t.id === id);
  const parent = type.parentId && TYPES.find((t) => t.id === type.parentId);
  return parent ? `${parent.name} › ${type.name}` : type.name;
}

function makeTasks(random, timer, completed) {
  const count = random.weighted([[0, 2], [1, 3], [2, 4], [3, 3], [4, 1]]);
  return random.sample(timer.tasks, count).map((text, i) => ({
    id: `t${random.int(1e6, 9e6)}${i}`,
    text,
    done: random.chance(completed ? 0.8 : 0.35),
  }));
}

/** Duration and outcome of one session. */
function playSession(random, timer) {
  if (timer.mode === 'stopwatch') {
    return { status: 'completed', durationSec: random.int(15, 110) * 60 };
  }
  const planned = timer.minutes * 60;
  if (random.chance(0.1)) return { status: 'abandoned', durationSec: Math.round(planned * (0.15 + random.next() * 0.7)) };
  if (random.chance(0.06)) return { status: 'completed', durationSec: Math.round(planned * (0.6 + random.next() * 0.35)) };
  return { status: 'completed', durationSec: planned };
}

function sessionsForDay(random, day, now, counter) {
  const weekend = day.getDay() === 0 || day.getDay() === 6;
  if (random.chance(weekend ? 0.3 : 0.08)) return []; // a day off
  const count = weekend ? random.int(1, 3) : random.int(2, 6);
  const weights = TIMERS.map((t) => [t, weekend ? t.weekend : t.weekday]).filter(([, w]) => w > 0);

  const sessions = [];
  let cursor = new Date(day.getFullYear(), day.getMonth(), day.getDate(), random.int(7, 10), random.pick([0, 15, 30, 45])).getTime();
  const bedtime = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 21).getTime();
  for (let i = 0; i < count && cursor < bedtime; i++) {
    const timer = random.weighted(weights);
    const { rounds = 1 } = timer;
    const seriesId = `demo-series-${counter.next}`;
    for (let round = 1; round <= rounds; round++) {
      const { status, durationSec } = playSession(random, timer);
      const start = cursor;
      const end = start + durationSec * 1000;
      if (end > now) return sessions; // nothing in the future
      sessions.push({
        id: `demo-s-${counter.next++}`,
        timerId: timer.id,
        timerName: timer.name,
        typeIds: [...timer.typeIds],
        typeNames: timer.typeIds.map(typeLabel),
        mode: timer.mode,
        plannedSec: timer.mode === 'countdown' ? timer.minutes * 60 : 0,
        startedAt: new Date(start).toISOString(),
        endedAt: new Date(end).toISOString(),
        durationSec,
        status,
        tasks: makeTasks(random, timer, status === 'completed'),
        ...(rounds > 1 && { series: { id: seriesId, round, rounds } }),
      });
      cursor = end;
      if (status === 'abandoned') break; // giving up ends the series
      if (round < rounds) cursor += timer.restMinutes * MINUTE;
    }
    cursor += random.int(5, 75) * MINUTE; // break before the next one
  }
  return sessions;
}

function generateDemoData({ now = new Date(), seed = 2026 } = {}) {
  const random = createRandom(seed);
  const counter = { next: 1 };
  const sessions = [];
  for (let back = DAYS - 1; back >= 0; back--) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
    sessions.push(...sessionsForDay(random, day, now.getTime(), counter));
  }

  return {
    types: TYPES,
    timers: TIMERS.map(({ id, name, typeIds, mode, minutes, rounds = 1, restMinutes = 5 }) => ({ id, name, typeIds, mode, minutes, rounds, restMinutes })),
    sessions,
    tasks: TASK_LIST.map(([text, done], i) => ({
      id: `demo-task-${i + 1}`, text, done, createdAt: new Date(now.getTime() - (TASK_LIST.length - i) * 2 * 24 * 60 * MINUTE).toISOString(),
    })),
    state: {
      selectedTimerId: 'demo-t-cyber',
      draftTasks: [
        { id: 'demo-draft-1', text: 'Finish SQL injection lab', done: false, taskId: 'demo-task-7' },
        { id: 'demo-draft-2', text: 'Write notes on prepared statements', done: false },
      ],
      active: null,
    },
  };
}

module.exports = { generateDemoData };
