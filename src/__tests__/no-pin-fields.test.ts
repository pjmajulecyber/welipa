/**
 * Rule 1: Welipa never asks for, displays, stores or logs a mobile money PIN,
 * bank password or card PIN. These static checks fail the build if a field
 * that could collect one appears anywhere in the app source.
 */
import fs from 'fs';
import path from 'path';

const ROOTS = ['src', 'app'].map((d) => path.join(__dirname, '..', '..', d));

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : sourceFiles(p);
    return /\.(ts|tsx)$/.test(e.name) ? [p] : [];
  });
}

const files = ROOTS.flatMap(sourceFiles).map((p) => ({ p, src: fs.readFileSync(p, 'utf8') }));

describe('no PIN or password collection', () => {
  it('scans a meaningful number of files', () => {
    expect(files.length).toBeGreaterThan(50);
  });

  it('never uses secureTextEntry (the only secret, the Welipa passcode, uses its own keypad)', () => {
    const offenders = files.filter((f) => /secureTextEntry/.test(f.src)).map((f) => f.p);
    expect(offenders).toEqual([]);
  });

  it('never uses password autofill hints on inputs', () => {
    const offenders = files
      .filter((f) => /(textContentType|autoComplete)\s*=\s*["'{][^}\n]*(password|pin)/i.test(f.src))
      .map((f) => f.p);
    expect(offenders).toEqual([]);
  });

  it('API request schemas have no pin or password fields', () => {
    const schemas = files.filter((f) => f.p.includes(`${path.sep}schemas${path.sep}`));
    const offenders = schemas.filter((f) => /^\s*(pin|password|cardPin|mobileMoneyPin)\s*:/im.test(f.src)).map((f) => f.p);
    expect(offenders).toEqual([]);
  });

  it('no form field is labelled as a PIN or password', () => {
    const offenders = files
      .filter((f) => /label=\{t\(['"][^'"]*(pin|password)[^'"]*['"]/i.test(f.src))
      .map((f) => f.p);
    expect(offenders).toEqual([]);
  });
});
