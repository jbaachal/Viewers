// Hide the viewport during a study switch until the grid has a display set for
// the requested study and no longer contains the study being left.
export function isViewportReadyForNewStudy(
  viewports: Map<string, any>,
  getDisplaySet: (id: string) => any,
  requestedUid: string,
  previousUid: string
): boolean {
  const ids = Array.from(viewports.values()).flatMap(viewport => viewport.displaySetInstanceUIDs || []);
  const sets = ids.map(getDisplaySet);
  return sets.some(item => item?.StudyInstanceUID === requestedUid) &&
    sets.every(item => Boolean(item) && item.StudyInstanceUID !== previousUid);
}
