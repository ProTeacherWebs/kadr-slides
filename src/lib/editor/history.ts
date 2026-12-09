import { Deck } from "@/types/presentation";

export interface HistoryState {
  past: Deck[];
  present: Deck | null;
  future: Deck[];
  maxHistory: number;
}

export function createInitialHistory(maxHistory = 60): HistoryState {
  return {
    past: [],
    present: null,
    future: [],
    maxHistory,
  };
}

export function initHistory(deck: Deck, maxHistory = 60): HistoryState {
  return {
    past: [],
    present: structuredClone(deck),
    future: [],
    maxHistory,
  };
}

export function commitHistory(state: HistoryState, nextDeck: Deck): HistoryState {
  if (!state.present) {
    return initHistory(nextDeck, state.maxHistory);
  }
  const clonedNext = structuredClone(nextDeck);
  const past = [...state.past, structuredClone(state.present)].slice(-state.maxHistory);
  return {
    past,
    present: clonedNext,
    future: [],
    maxHistory: state.maxHistory,
  };
}

export function updatePresentOnly(state: HistoryState, nextDeck: Deck): HistoryState {
  return {
    ...state,
    present: structuredClone(nextDeck),
  };
}

export function undoHistory(state: HistoryState): HistoryState {
  if (state.past.length === 0 || !state.present) return state;
  const previous = state.past[state.past.length - 1];
  const newPast = state.past.slice(0, -1);
  return {
    ...state,
    past: newPast,
    present: structuredClone(previous),
    future: [structuredClone(state.present), ...state.future].slice(0, state.maxHistory),
  };
}

export function redoHistory(state: HistoryState): HistoryState {
  if (state.future.length === 0 || !state.present) return state;
  const next = state.future[0];
  const newFuture = state.future.slice(1);
  return {
    ...state,
    past: [...state.past, structuredClone(state.present)].slice(-state.maxHistory),
    present: structuredClone(next),
    future: newFuture,
  };
}

export function canUndo(state: HistoryState): boolean {
  return state.past.length > 0;
}

export function canRedo(state: HistoryState): boolean {
  return state.future.length > 0;
}
