import { TypeModel } from './TypeModel.js';
import { TimerModel } from './TimerModel.js';
import { SessionModel } from './SessionModel.js';
import { FocusModel } from './FocusModel.js';
import { TaskModel } from './TaskModel.js';
import { TaskListModel } from './TaskListModel.js';
import { StatsModel } from './StatsModel.js';

/** All models over one Database. */
export function createModels(db) {
  const types = new TypeModel(db);
  const timers = new TimerModel(db);
  return {
    types,
    timers,
    sessions: new SessionModel(db, types),
    focus: new FocusModel(db, types, timers),
    tasks: new TaskModel(db),
    taskList: new TaskListModel(db),
    stats: new StatsModel(db, types, timers),
  };
}
