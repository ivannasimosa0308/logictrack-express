import { useEffect, useState } from 'react';

/**
 * Retrasa la propagación de un valor reactivo hasta que transcurre `delayMs`
 * sin nuevos cambios. Equivalente en React a debounceTime() de RxJS.
 */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    // Cleanup: cancela el temporizador pendiente si el valor cambia antes del plazo o se desmonta
    return () => {
      window.clearTimeout(timerId);
    };
  }, [value, delayMs]);

  return debouncedValue;
}
