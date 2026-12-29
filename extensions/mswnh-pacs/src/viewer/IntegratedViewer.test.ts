import React from 'react';
import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { IntegratedViewer } from './IntegratedViewer';
import { setViewerWorklistContext, takeViewerWorklistContext } from '../dashboard/utils/viewerWorklistContext';
import { setReportHasChanges } from './viewerNavigationGuard';

const mockNavigate = jest.fn();
const mockStudy = (uid: string) => ({
  id: uid, studyInstanceUid: uid, patient: { name: `Patient ${uid}`, mrn: 'TEST' },
  examination: 'Synthetic examination', modality: 'CT', archiveStudyAvailable: true, notes: [],
});
const mockWorklist = {
  getStudy: jest.fn(async uid => mockStudy(uid)),
  openStudy: jest.fn(async uid => mockStudy(uid)),
  queryStudies: jest.fn(async () => ({ studies: [mockStudy('1.2.1'), mockStudy('1.2.2')], total: 2 })),
  addStudyNote: jest.fn(),
};
const mockServices = { worklist: mockWorklist };
jest.mock('react-router-dom', () => ({
  useLocation: () => ({ pathname: '/viewer', search: '?StudyInstanceUIDs=1.2.1' }),
  useNavigate: () => mockNavigate,
}));
jest.mock('@ohif/ui-next', () => ({
  Button: ({ children, ...props }) => require('react').createElement('button', props, children),
  useImageViewer: () => ({ StudyInstanceUIDs: ['1.2.1'] }),
}));
jest.mock('@ohif/core', () => ({ DicomMetadataStore: { getStudy: () => null }, utils: { formatPN: x => x } }));
jest.mock('../dashboard/context/DashboardProvider', () => ({
  DashboardProvider: ({ children }) => children,
  useDashboardContext: () => ({ services: mockServices }),
}));
jest.mock('../dashboard/components/layout/DashboardShell', () => ({ DashboardShell: ({ children }) => children }));
jest.mock('../dashboard/components/worklist/StudyNotesDialog', () => ({ StudyNotesDialog: () => null }));

const servicesManager = { services: {
  measurementService: { getMeasurements: () => [] },
  displaySetService: {
    EVENTS: { DISPLAY_SETS_CHANGED: 'changed', DISPLAY_SETS_ADDED: 'added' },
    getActiveDisplaySets: () => [{ StudyInstanceUID: '1.2.1' }],
    subscribe: () => ({ unsubscribe: () => undefined }),
  },
  panelService: { activatePanel: jest.fn() },
}};

beforeEach(() => {
  jest.clearAllMocks();
  setViewerWorklistContext({ currentUid: '1.2.1', studyUids: ['1.2.1', '1.2.2'],
    query: { page: 1, pageSize: 10 }, page: 1, pageSize: 10, total: 2,
    returnSearch: '?assigned=me&study=1.2.1', scrollTop: 20 });
});
afterEach(() => { cleanup(); takeViewerWorklistContext(); setReportHasChanges(false); jest.restoreAllMocks(); });

it('returns to the originating worklist context', () => {
  render(React.createElement(IntegratedViewer, { servicesManager }, React.createElement('div', null, 'OHIF viewport')));
  fireEvent.click(screen.getByRole('button', { name: /Back to Worklist/ }));
  expect(mockNavigate).toHaveBeenCalledWith('/worklist?assigned=me&study=1.2.1');
});

it('opens the next queued study through the audited worklist action', async () => {
  render(React.createElement(IntegratedViewer, { servicesManager }, React.createElement('div', null, 'OHIF viewport')));
  fireEvent.click(screen.getByRole('button', { name: 'Next Study' }));
  await waitFor(() => expect(mockWorklist.openStudy).toHaveBeenCalledWith('1.2.2'));
  await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/viewer?StudyInstanceUIDs=1.2.2'));
});

it('keeps the current study open when unsaved report changes are not discarded', () => {
  setReportHasChanges(true);
  jest.spyOn(window, 'confirm').mockReturnValue(false);
  render(React.createElement(IntegratedViewer, { servicesManager }, React.createElement('div', null, 'OHIF viewport')));
  fireEvent.click(screen.getByRole('button', { name: /Back to Worklist/ }));
  expect(mockNavigate).not.toHaveBeenCalled();
});

it('opens the existing report panel', () => {
  render(React.createElement(IntegratedViewer, { servicesManager }, React.createElement('div', null, 'OHIF viewport')));
  fireEvent.click(screen.getByRole('button', { name: 'Report' }));
  expect(servicesManager.services.panelService.activatePanel).toHaveBeenCalledWith('@mswnh/extension-pacs.panelModule.studyReport', true);
});

it('does not navigate if the worklist order has changed', async () => {
  mockWorklist.queryStudies.mockResolvedValueOnce({
    studies: [mockStudy('1.2.1'), mockStudy('1.2.9')], total: 2,
  });
  render(React.createElement(IntegratedViewer, { servicesManager }, React.createElement('div', null, 'OHIF viewport')));
  fireEvent.click(screen.getByRole('button', { name: 'Next Study' }));
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('worklist changed'));
  expect(mockWorklist.openStudy).not.toHaveBeenCalled();
  expect(mockNavigate).not.toHaveBeenCalled();
});

it('requires review before navigating to a study with a popup note', async () => {
  mockWorklist.openStudy.mockResolvedValueOnce({ ...mockStudy('1.2.2'), notes: [{ popupOnOpen: true }] } as any);
  render(React.createElement(IntegratedViewer, { servicesManager }, React.createElement('div', null, 'OHIF viewport')));
  fireEvent.click(screen.getByRole('button', { name: 'Next Study' }));
  await waitFor(() => expect(mockWorklist.openStudy).toHaveBeenCalledWith('1.2.2'));
  expect(mockNavigate).not.toHaveBeenCalled();
});
