/** foottrailjs: a foottrace record of each thing that a person or an agent does in an app. */
export { createActions, createTrail, openTrail } from './facade/index.ts';
export type { Actor, ActorInput } from './actor/index.ts';
export type { Reasons } from './checks/index.ts';
export type { Action, Actions, Agent, Ended, Heard, Offer, Question, Refusal, Told } from './actions/index.ts';
export type { SavedTrail, Step, StepRow, Trail, TrailEvent, TrailRecord } from './steps/index.ts';
