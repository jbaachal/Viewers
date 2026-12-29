import type { StudyQuery } from '../models';
import type { WorklistService } from '../services/WorklistService';

// Kept only in memory for the lifetime of this tab. Patient details are not
// copied into persistent storage or additional URLs.
export type ViewerWorklistContext = {
  currentUid: string;
  previousUid?: string;
  studyUids: string[];
  query: StudyQuery;
  page: number;
  pageSize: number;
  total: number;
  returnSearch: string;
  scrollTop: number;
};

let context: ViewerWorklistContext | null = null;

export function setViewerWorklistContext(value: ViewerWorklistContext) { context = value; }
export function getViewerWorklistContext(uid: string): ViewerWorklistContext | null {
  return context?.currentUid === uid ? context : null;
}
export function takeViewerWorklistContext(): ViewerWorklistContext | null {
  const value = context;
  context = null;
  return value;
}

export async function findAdjacentStudy(
  context: ViewerWorklistContext,
  direction: -1 | 1,
  worklist: Pick<WorklistService, 'queryStudies'>
): Promise<{ uid: string; context: ViewerWorklistContext } | null> {
  const currentPage = await worklist.queryStudies({ ...context.query, page: context.page, pageSize: context.pageSize });
  const currentIds = currentPage.studies.map(item => item.studyInstanceUid);
  if (currentPage.total !== context.total || currentIds.join('|') !== context.studyUids.join('|'))
    throw new Error('The worklist changed. Return to the worklist and refresh before navigating.');
  const index = currentIds.indexOf(context.currentUid);
  if (index < 0) throw new Error('The study is no longer in this worklist.');
  let nextIndex = index + direction;
  if (nextIndex >= 0 && nextIndex < currentIds.length)
    return { uid: currentIds[nextIndex], context };
  const page = context.page + direction;
  if (page < 1 || (page - 1) * context.pageSize >= context.total) return null;
  const adjacent = await worklist.queryStudies({ ...context.query, page, pageSize: context.pageSize });
  if (adjacent.total !== context.total || !adjacent.studies.length)
    throw new Error('The worklist changed. Return to the worklist and refresh before navigating.');
  const studyUids = adjacent.studies.map(item => item.studyInstanceUid);
  nextIndex = direction > 0 ? 0 : studyUids.length - 1;
  return { uid: studyUids[nextIndex], context: { ...context, page, studyUids } };
}
