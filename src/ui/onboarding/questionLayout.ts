import { createContext, useContext, useSyncExternalStore } from 'react';

import { PRODUCT } from '../../config/product';

/**
 * How the setup questions are laid out:
 * - `banner`: the question's art kept whole at the top (as on the Winter Arc screen), the question
 *   and its full-width answers right under it;
 * - `chat`: the run's guide asks each question in a chat, typed live, the previous answers above;
 * - `immersion`: as on the Winter Arc screen, the art on the top half under a deep veil fading into
 *   the realm's night, the question centred over it at the top, its answers at the bottom.
 */
export type QuestionLayout = 'banner' | 'chat' | 'immersion';

/** In the admin's style menu, in this order. */
export const QUESTION_LAYOUTS: readonly QuestionLayout[] = ['banner', 'chat', 'immersion'];

let current: QuestionLayout = PRODUCT.onboarding.questionLayout;
const listeners = new Set<() => void>();

/** Kept for the whole session, so the admin can compare both on every page of the run. */
export function useQuestionLayout(): [QuestionLayout, (next: QuestionLayout) => void] {
  const layout = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
  const set = (next: QuestionLayout) => {
    current = next;
    listeners.forEach((listener) => listener());
  };
  return [layout, set];
}

/** In a chat question the guide asks it, in immersion it sits at the top of the page: the step's own title is not drawn again. */
export const StepTitleHiddenContext = createContext(false);

export const useStepTitleHidden = () => useContext(StepTitleHiddenContext);
