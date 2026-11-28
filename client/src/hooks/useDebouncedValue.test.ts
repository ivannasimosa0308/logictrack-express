import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useDebouncedValue } from './useDebouncedValue';

describe('useDebouncedValue — retardo reactivo y limpieza de temporizadores (Tarea 5)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('devuelve el valor inicial de inmediato y retrasa las actualizaciones hasta cumplir delayMs', () => {
    vi.useFakeTimers();

    const { result, rerender } = renderHook(
      ({ value, delay }) => useDebouncedValue(value, delay),
      { initialProps: { value: '', delay: 300 } },
    );

    expect(result.current).toBe('');

    rerender({ value: 'LTK', delay: 300 });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(result.current).toBe('');

    // Nuevo tecleo antes de los 300 ms reinicia el temporizador (evita peticiones intermedias)
    rerender({ value: 'LTK-4092', delay: 300 });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(result.current).toBe('');

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current).toBe('LTK-4092');
  });

  it('limpia el temporizador pendiente al desmontar el componente (sin memory leak)', () => {
    vi.useFakeTimers();
    const clearTimeoutSpy = vi.spyOn(window, 'clearTimeout');

    const { rerender, unmount } = renderHook(
      ({ value }) => useDebouncedValue(value, 300),
      { initialProps: { value: '' } },
    );

    rerender({ value: 'LTK-4092-ES' });
    unmount();

    expect(clearTimeoutSpy).toHaveBeenCalled();
    clearTimeoutSpy.mockRestore();
  });
});
