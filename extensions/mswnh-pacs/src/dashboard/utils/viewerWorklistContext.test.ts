import { findAdjacentStudy, getViewerWorklistContext, setViewerWorklistContext, takeViewerWorklistContext, type ViewerWorklistContext } from './viewerWorklistContext';

const context: ViewerWorklistContext = {
  currentUid: '1.2.2', studyUids: ['1.2.1', '1.2.2'],
  query: { priorities: ['URGENT'], sortBy: 'receivedAt', sortDirection: 'desc' },
  page: 1, pageSize: 2, total: 3, returnSearch: '?priority=urgent', scrollTop: 42,
};

afterEach(() => takeViewerWorklistContext());

it('keeps context in memory and only returns it for the active study', () => {
  setViewerWorklistContext(context);
  expect(getViewerWorklistContext('1.2.1')).toBeNull();
  expect(getViewerWorklistContext('1.2.2')).toEqual(context);
  expect(takeViewerWorklistContext()).toEqual(context);
  expect(getViewerWorklistContext('1.2.2')).toBeNull();
});

it('navigates across pages using the original filters and sort', async () => {
  const queryStudies = jest.fn(async query => ({
    studies: (query.page === 1 ? ['1.2.1', '1.2.2'] : ['1.2.3']).map(studyInstanceUid => ({ studyInstanceUid })),
    total: 3, page: query.page, pageSize: 2,
  })) as any;
  const result = await findAdjacentStudy(context, 1, { queryStudies });
  expect(result?.uid).toBe('1.2.3');
  expect(result?.context.page).toBe(2);
  expect(queryStudies).toHaveBeenLastCalledWith({ ...context.query, page: 2, pageSize: 2 });
});

it('does not select a different study when the worklist changed', async () => {
  const queryStudies = jest.fn(async () => ({
    studies: [{ studyInstanceUid: '1.2.4' }, { studyInstanceUid: '1.2.2' }], total: 3,
  })) as any;
  await expect(findAdjacentStudy(context, 1, { queryStudies })).rejects.toThrow('worklist changed');
});

it('does not go past the first study', async () => {
  const queryStudies = jest.fn(async () => ({
    studies: [{ studyInstanceUid: '1.2.1' }, { studyInstanceUid: '1.2.2' }], total: 3,
  })) as any;
  await expect(findAdjacentStudy({ ...context, currentUid: '1.2.1' }, -1, { queryStudies })).resolves.toBeNull();
});
