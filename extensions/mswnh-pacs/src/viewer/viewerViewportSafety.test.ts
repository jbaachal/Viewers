import { isViewportReadyForNewStudy } from './viewerViewportSafety';

const sets: Record<string, any> = { old: { StudyInstanceUID: '1.2.1' }, next: { StudyInstanceUID: '1.2.2' } };
const ready = (ids: string[]) => isViewportReadyForNewStudy(
  new Map([['viewport', { displaySetInstanceUIDs: ids }]]), id => sets[id], '1.2.2', '1.2.1'
);

it('keeps the viewport covered while old or unknown images remain', () => {
  expect(ready([])).toBe(false);
  expect(ready(['old'])).toBe(false);
  expect(ready(['old', 'next'])).toBe(false);
  expect(ready(['next', 'unknown'])).toBe(false);
  expect(ready(['next'])).toBe(true);
});
