import {
  emailIssue,
  isCompleteCode,
  normalizeCode,
  normalizeEmail,
  passwordIssue,
  resendWaitSeconds,
} from '../auth';

const rules = { minLength: 8, maxLength: 128 };

describe('auth form checks', () => {
  it('normalizes emails', () => {
    expect(normalizeEmail('  Hero@Example.COM ')).toBe('hero@example.com');
  });

  it('flags missing and malformed emails', () => {
    expect(emailIssue('   ')).toBe('missing');
    expect(emailIssue('hero')).toBe('invalid');
    expect(emailIssue('hero@example')).toBe('invalid');
    expect(emailIssue('he ro@example.com')).toBe('invalid');
    expect(emailIssue(' hero@example.com ')).toBeNull();
  });

  it('checks new password length', () => {
    expect(passwordIssue('', rules)).toBe('missing');
    expect(passwordIssue('1234567', rules)).toBe('tooShort');
    expect(passwordIssue('12345678', rules)).toBeNull();
    expect(passwordIssue('x'.repeat(129), rules)).toBe('tooLong');
  });

  it('keeps only the digits of a code', () => {
    expect(normalizeCode('123 456', 6)).toBe('123456');
    expect(normalizeCode('12-34-56-78', 6)).toBe('123456');
    expect(normalizeCode('abc', 6)).toBe('');
    expect(isCompleteCode('123456', 6)).toBe(true);
    expect(isCompleteCode('12345', 6)).toBe(false);
  });

  it('counts down the resend cooldown', () => {
    expect(resendWaitSeconds(null, 10_000, 30)).toBe(0);
    expect(resendWaitSeconds(10_000, 10_000, 30)).toBe(30);
    expect(resendWaitSeconds(10_000, 10_500, 30)).toBe(30);
    expect(resendWaitSeconds(10_000, 39_100, 30)).toBe(1);
    expect(resendWaitSeconds(10_000, 40_000, 30)).toBe(0);
  });
});
