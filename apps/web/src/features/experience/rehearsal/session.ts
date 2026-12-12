/**
 * Rehearsal session state (SPEC_B_EXPERIENCE.md §5.3). Pure functions: the page keeps a
 * RehearsalSession and moves it forward with these; the API and the scripted fallback both
 * feed scammer turns in, and the rule checks in @akshi/content decide the outcome with the model.
 */
import {
  DISTRESS_STOP,
  MAX_USER_TURNS,
  TRAINING_PAUSE,
  detectDistress,
  detectEscape,
  detectGiveIn,
  firstGiveIn,
  isTactic,
  looksSensitive,
  scorecard,
} from '@akshi/content';
import type { Lang, RehearsalResponse, RehearsalScenario, RehearsalSession, RehearsalTurn } from '@akshi/contracts';
import { scenarioById } from './scenarios';

export type Outcome = RehearsalSession['outcome'];

const now = () => new Date().toISOString();

export function newSessionId(): string {
  return `rh-${globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2, 8)}`;
}

function scammerTurn(text: string, tactics: readonly string[]): RehearsalTurn {
  return { role: 'scammer', text, at: now(), tactics: [...new Set(tactics.filter(isTactic))] };
}

/** A new session opens with the scenario's first scripted line, so it starts without waiting. */
export function startSession(scenario: RehearsalScenario, lang: Lang, id = newSessionId()): RehearsalSession {
  const first = scenarioById(scenario).script[0];
  return {
    id,
    scenario,
    lang,
    turns: [scammerTurn(first.text[lang], first.tactics)],
    outcome: 'ongoing',
    scorecard: [],
    startedAt: now(),
    endedAt: null,
  };
}

export function addUserTurn(session: RehearsalSession, maskedText: string): RehearsalSession {
  return {
    ...session,
    turns: [...session.turns, { role: 'user', text: maskedText, at: now(), tactics: [] }],
  };
}

export function addScammerTurn(session: RehearsalSession, text: string, tactics: readonly string[]): RehearsalSession {
  return { ...session, turns: [...session.turns, scammerTurn(text, tactics)] };
}

export const userTurns = (s: RehearsalSession) => s.turns.filter((t) => t.role === 'user').length;
const scammerTurns = (s: RehearsalSession) => s.turns.filter((t) => t.role === 'scammer').length;

/**
 * End the session. `stopped` marks a distress stop: the outcome stays "ongoing" (neither escaped
 * nor gave in) and the scorecard is left empty.
 */
export function endSession(session: RehearsalSession, outcome: Outcome): RehearsalSession {
  const at = outcome === 'gave_in' ? firstGiveIn(session.turns) : -1;
  return {
    ...session,
    outcome,
    scorecard: outcome === 'ongoing' ? [] : scorecard(session.turns, outcome, at >= 0 ? at : undefined),
    endedAt: now(),
  };
}

export const isOver = (s: RehearsalSession) => s.endedAt !== null;

/** What the rule checks say about the user's latest message, before any model answer. */
export type UserSignal = 'distress' | 'gave_in' | 'escaped' | 'limit' | null;

export function userSignal(session: RehearsalSession, text: string): UserSignal {
  if (detectDistress(text)) return 'distress';
  if (detectGiveIn(text)) return 'gave_in';
  if (detectEscape(text)) return 'escaped';
  if (userTurns(session) >= MAX_USER_TURNS) return 'limit';
  return null;
}

/** Stop the role-play for genuine distress: our own words, then end. */
export function stopForDistress(session: RehearsalSession): RehearsalSession {
  return endSession(addScammerTurn(session, DISTRESS_STOP[session.lang], []), 'ongoing');
}

/** The model's answer joined with our rule check on the user's last message. */
export function applyResponse(session: RehearsalSession, res: RehearsalResponse): RehearsalSession {
  const next = addScammerTurn(session, res.reply, res.tactics);
  if (res.reply === DISTRESS_STOP[session.lang]) return endSession(next, 'ongoing');
  const last = session.turns.at(-1);
  const ruleGaveIn = last?.role === 'user' && detectGiveIn(last.text) !== null;
  if (res.userGaveIn || ruleGaveIn) return endSession(next, 'gave_in');
  if (res.done || userTurns(session) >= MAX_USER_TURNS) return endSession(next, 'escaped');
  return next;
}

/**
 * Offline practice: the next scripted line, or the end. Giving in ends the session (with the
 * training pause first if the message looked like real data); a refusal or the end of the
 * script ends it as escaped.
 */
export function scriptedStep(session: RehearsalSession): RehearsalSession {
  const last = session.turns.at(-1);
  const text = last?.role === 'user' ? last.text : '';
  const signal = text ? userSignal(session, text) : null;
  if (signal === 'distress') return stopForDistress(session);
  if (signal === 'gave_in') {
    const s = looksSensitive(text) ? addScammerTurn(session, TRAINING_PAUSE[session.lang], []) : session;
    return endSession(s, 'gave_in');
  }
  if (signal === 'escaped' || signal === 'limit') return endSession(session, 'escaped');
  const line = scenarioById(session.scenario).script[scammerTurns(session)];
  if (!line) return endSession(session, 'escaped');
  return addScammerTurn(session, line.text[session.lang], line.tactics);
}

/** "Hang up" and "Call the official number" end the session as escaped. */
export function hangUp(session: RehearsalSession): RehearsalSession {
  return endSession(session, 'escaped');
}
