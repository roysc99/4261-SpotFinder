export const INITIAL_PROMPT_DELAY_MS = 2 * 60_000;
export const PROMPT_INTERVAL_MS = 60 * 60_000;

export type PromptSchedule = { placeId: string; nextPromptAt: number };
export type ScheduledPrompt = { placeId: string; shownAt: number };
export type PromptScheduleState = {
  visit: PromptSchedule | null;
  prompt: ScheduledPrompt | null;
};

type Action =
  | { type: "restore"; visit: PromptSchedule | null }
  | { type: "location"; placeId: string | null; now: number }
  | { type: "show"; placeId: string; now: number }
  | { type: "dismiss"; prompt: ScheduledPrompt }
  | { type: "pause" };

export const emptyPromptSchedule: PromptScheduleState = {
  visit: null,
  prompt: null,
};

export function promptScheduleReducer(
  state: PromptScheduleState,
  action: Action,
): PromptScheduleState {
  switch (action.type) {
    case "restore":
      return { visit: action.visit, prompt: null };
    case "location":
      if (action.placeId === state.visit?.placeId) return state;
      if (!action.placeId) return state.visit ? emptyPromptSchedule : state;
      return {
        visit: {
          placeId: action.placeId,
          nextPromptAt: action.now + INITIAL_PROMPT_DELAY_MS,
        },
        prompt: null,
      };
    case "show":
      if (
        state.visit?.placeId !== action.placeId ||
        action.now < state.visit.nextPromptAt
      ) return state;
      return {
        visit: {
          placeId: action.placeId,
          nextPromptAt: action.now + PROMPT_INTERVAL_MS,
        },
        prompt: { placeId: action.placeId, shownAt: action.now },
      };
    case "dismiss":
      // An old card may finish submitting or run its cleanup after a new card opens.
      if (
        state.prompt?.placeId !== action.prompt.placeId ||
        state.prompt.shownAt !== action.prompt.shownAt
      ) return state;
      return { ...state, prompt: null };
    case "pause":
      return state.prompt ? { ...state, prompt: null } : state;
  }
}
