let reportHasChanges = false;

export function setReportHasChanges(value: boolean) { reportHasChanges = value; }

export function hasUnsavedViewerChanges(measurementService: any): boolean {
  return reportHasChanges || Boolean(measurementService?.getMeasurements?.().some(item => item.isDirty));
}

export function confirmLeaveViewer(measurementService: any): boolean {
  return !hasUnsavedViewerChanges(measurementService) ||
    window.confirm('You have unsaved report changes or annotations. Leave this study and discard them?');
}
