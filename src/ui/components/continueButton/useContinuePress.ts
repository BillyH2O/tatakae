import { useCallback, useState } from 'react';

import { continueButton } from '../../theme/continueButton';
import { type ContinueAction, ContinuePressController, runContinuePress } from './ContinuePressController';

/** Binds the press gate to React state. Pending presses disable the control without a spinner. */
export function useContinuePress(onPress: ContinueAction, disabled = false) {
  const [controller] = useState(() => new ContinuePressController());
  const [pending, setPending] = useState(false);

  const press = useCallback(() => {
    return runContinuePress(controller, disabled, onPress, setPending, {
      reentryMs: continueButton.motion.reentryMs,
    });
  }, [controller, disabled, onPress]);

  return { pending, press, inactive: disabled || pending };
}
