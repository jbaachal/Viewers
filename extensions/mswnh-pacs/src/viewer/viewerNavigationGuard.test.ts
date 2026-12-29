import { confirmLeaveViewer, hasUnsavedViewerChanges, setReportHasChanges } from './viewerNavigationGuard';

afterEach(() => { setReportHasChanges(false); jest.restoreAllMocks(); });

it('allows navigation when there are no unsaved changes', () => {
  const confirm = jest.spyOn(window, 'confirm');
  expect(confirmLeaveViewer({ getMeasurements: () => [] })).toBe(true);
  expect(confirm).not.toHaveBeenCalled();
});

it('asks before discarding changed reports or annotations', () => {
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
  setReportHasChanges(true);
  expect(confirmLeaveViewer({ getMeasurements: () => [] })).toBe(false);
  setReportHasChanges(false);
  expect(hasUnsavedViewerChanges({ getMeasurements: () => [{ isDirty: true }] })).toBe(true);
  expect(confirmLeaveViewer({ getMeasurements: () => [{ isDirty: true }] })).toBe(false);
  expect(confirm).toHaveBeenCalledTimes(2);
});
