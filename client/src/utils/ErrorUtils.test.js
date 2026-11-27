import { describe, expect, it, vi } from 'vitest';
import { getError, GLOBAL_ERROR, handleClientSideError, handleErrors } from './ErrorUtils';

describe('ErrorUtils', () => {
  it('maps server field validation errors via setError', () => {
    const setError = vi.fn();
    handleErrors(
      {
        response: {
          data: {
            errors: {
              email: ['Email is invalid', 'Second message'],
              name: 'Required',
            },
          },
        },
      },
      setError
    );

    expect(setError).toHaveBeenCalledWith('email', { type: 'server', message: 'Email is invalid' });
    expect(setError).toHaveBeenCalledWith('name', { type: 'server', message: 'Required' });
  });

  it('maps top-level message, network errors, and generic fallbacks to GLOBAL_ERROR', () => {
    const setError = vi.fn();
    handleErrors({ response: { data: { message: 'Order already paid' } } }, setError);
    expect(setError).toHaveBeenCalledWith(GLOBAL_ERROR, { type: 'client', message: 'Order already paid' });

    setError.mockClear();
    handleErrors({ message: 'Network Error' }, setError);
    expect(setError).toHaveBeenCalledWith(GLOBAL_ERROR, { type: 'client', message: 'Network Error' });

    setError.mockClear();
    handleErrors(new Error('unexpected'), setError);
    expect(setError).toHaveBeenCalledWith(GLOBAL_ERROR, { type: 'client', message: 'Something went wrong' });
  });

  it('reads field error message and supports client-side field errors', () => {
    const setError = vi.fn();
    handleClientSideError('password', 'Mismatch', setError);
    expect(setError).toHaveBeenCalledWith('password', { type: 'client', message: 'Mismatch' });
    expect(getError({ password: { message: 'Mismatch' } }, 'password')).toBe('Mismatch');
  });
});
