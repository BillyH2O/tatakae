const mockInit = jest.fn();
const mockWrap = jest.fn((root: unknown) => ({ wrapped: root }));
jest.mock('@sentry/react-native', () => ({ init: mockInit, wrap: mockWrap, expoRouterIntegration: () => ({ name: 'ExpoRouter' }) }));

const Root = () => null;

function load(dsn: string | undefined, dev: boolean) {
  jest.resetModules();
  mockInit.mockClear();
  if (dsn === undefined) delete process.env.EXPO_PUBLIC_SENTRY_DSN;
  else process.env.EXPO_PUBLIC_SENTRY_DSN = dsn;
  (globalThis as { __DEV__?: boolean }).__DEV__ = dev;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('../monitoring') as typeof import('../monitoring');
}

describe('monitoring', () => {
  const dev = (globalThis as { __DEV__?: boolean }).__DEV__;
  afterAll(() => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = dev;
    delete process.env.EXPO_PUBLIC_SENTRY_DSN;
  });

  it('stays off without a DSN: nothing is sent, the root is untouched', () => {
    const m = load(undefined, false);
    expect(m.monitoringEnabled).toBe(false);
    expect(mockInit).not.toHaveBeenCalled();
    expect(m.withMonitoring(Root)).toBe(Root);
  });

  it('stays off in development even with a DSN', () => {
    expect(load('https://key@o0.ingest.sentry.io/0', true).monitoringEnabled).toBe(false);
    expect(mockInit).not.toHaveBeenCalled();
  });

  it('starts in a release build with a DSN, without personal data', () => {
    const m = load('https://key@o0.ingest.sentry.io/0', false);
    expect(m.monitoringEnabled).toBe(true);
    expect(mockInit).toHaveBeenCalledWith(expect.objectContaining({ sendDefaultPii: false, dsn: 'https://key@o0.ingest.sentry.io/0' }));
    expect(m.withMonitoring(Root)).toEqual({ wrapped: Root });
  });
});
