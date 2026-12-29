import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button, useImageViewer } from '@ohif/ui-next';
import { DicomMetadataStore, utils } from '@ohif/core';
import { DashboardProvider, useDashboardContext } from '../dashboard/context/DashboardProvider';
import { DashboardShell } from '../dashboard/components/layout/DashboardShell';
import { StudyNotesDialog } from '../dashboard/components/worklist/StudyNotesDialog';
import type { Study, StudyNote } from '../dashboard/models';
import { getViewerLaunchUrl } from '../dashboard/utils/getViewerLaunchUrl';
import { findAdjacentStudy, getViewerWorklistContext, setViewerWorklistContext, type ViewerWorklistContext } from '../dashboard/utils/viewerWorklistContext';
import { confirmLeaveViewer, hasUnsavedViewerChanges } from './viewerNavigationGuard';
import { isViewportReadyForNewStudy } from './viewerViewportSafety';

export function IntegratedViewer({ servicesManager, children }: { servicesManager: any; children: React.ReactNode }) {
  return <DashboardProvider servicesManager={servicesManager}>
    <ViewerShell servicesManager={servicesManager}>{children}</ViewerShell>
  </DashboardProvider>;
}

function ViewerShell({ servicesManager, children }: { servicesManager: any; children: React.ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const uid = (params.get('StudyInstanceUIDs') || params.get('studyInstanceUIDs') || '').split(/[;,]/)[0];
  const { services } = useDashboardContext();
  const { measurementService, displaySetService, panelService, viewportGridService } = servicesManager.services;
  const imageViewer = useImageViewer();
  const [study, setStudy] = useState<Study | null>(null);
  const [metadata, setMetadata] = useState<any>(null);
  const [moving, setMoving] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState<{ study: Study; context: ViewerWorklistContext } | null>(null);
  const [noteBusy, setNoteBusy] = useState(false);
  const [loadTimedOut, setLoadTimedOut] = useState(false);
  const [, setGridRevision] = useState(0);
  const worklist = getViewerWorklistContext(uid);
  const index = worklist?.studyUids.indexOf(uid) ?? -1;
  const position = worklist && index >= 0 ? (worklist.page - 1) * worklist.pageSize + index + 1 : null;
  const beforeNavigate = useCallback(() => confirmLeaveViewer(measurementService), [measurementService]);

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (hasUnsavedViewerChanges(measurementService)) { event.preventDefault(); event.returnValue = ''; }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [measurementService]);

  useEffect(() => {
    if (!viewportGridService?.subscribe) return;
    const update = () => setGridRevision(value => value + 1);
    const subscriptions = [viewportGridService.EVENTS.GRID_STATE_CHANGED, viewportGridService.EVENTS.VIEWPORTS_READY]
      .filter(Boolean).map(event => viewportGridService.subscribe(event, update));
    return () => subscriptions.forEach(subscription => subscription.unsubscribe());
  }, [viewportGridService]);

  useEffect(() => {
    let active = true;
    setStudy(null); setMetadata(null); setError(''); setMoving(false);
    if (uid && services) void services.worklist.getStudy(uid)
      .then(result => { if (active) setStudy(result); })
      .catch(() => { if (active) setError('Study details are unavailable.'); });
    const updateMetadata = () => {
      const matching = displaySetService.getActiveDisplaySets()?.find(item => item.StudyInstanceUID === uid);
      const current = uid ? DicomMetadataStore.getStudy(uid) : null;
      if (active && (current || matching)) setMetadata({ ...current, ...matching });
    };
    updateMetadata();
    const subscriptions = [
      displaySetService.subscribe(displaySetService.EVENTS.DISPLAY_SETS_CHANGED, updateMetadata),
      displaySetService.subscribe(displaySetService.EVENTS.DISPLAY_SETS_ADDED, updateMetadata),
    ];
    return () => { active = false; subscriptions.forEach(item => item.unsubscribe()); };
  }, [uid, services, displaySetService]);

  const back = () => {
    if (!beforeNavigate()) return;
    const context = getViewerWorklistContext(uid);
    navigate(`/worklist${context?.returnSearch ?? ''}`);
  };

  const finishMove = (next: Study, context: ViewerWorklistContext) => {
    const url = getViewerLaunchUrl(next);
    if (!url) { setError('The selected study is not available in the archive.'); setMoving(false); return; }
    const params = new URLSearchParams(context.returnSearch);
    params.set('study', next.studyInstanceUid);
    if (context.page > 1) params.set('page', String(context.page)); else params.delete('page');
    setViewerWorklistContext({ ...context, previousUid: uid, currentUid: next.studyInstanceUid, returnSearch: `?${params.toString()}` });
    setPending(null);
    navigate(url);
  };

  const move = async (direction: -1 | 1) => {
    const context = getViewerWorklistContext(uid);
    if (!context || !services || moving || !beforeNavigate()) return;
    setMoving(true); setError('');
    try {
      const adjacent = await findAdjacentStudy(context, direction, services.worklist);
      if (!adjacent) { setMoving(false); return; }
      const next = await services.worklist.getStudy(adjacent.uid);
      if (!next || !next.archiveStudyAvailable) throw new Error('The selected study is no longer available.');
      // Record the same audited open action used by the worklist. It also
      // enforces the server's reservation rules.
      const opened = await services.worklist.openStudy(next.id);
      if (opened.notes.some(note => note.popupOnOpen)) {
        setPending({ study: opened, context: adjacent.context }); setMoving(false); return;
      }
      finishMove(opened, adjacent.context);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not open the selected study.');
      setMoving(false);
    }
  };

  const addNote = async (input: Pick<StudyNote, 'type' | 'text' | 'popupOnOpen'>) => {
    if (!pending || !services) return;
    setNoteBusy(true);
    try {
      await services.worklist.addStudyNote(pending.study.id, input);
      const updated = await services.worklist.getStudy(pending.study.id);
      if (updated) setPending({ ...pending, study: updated });
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'The note could not be added.'); }
    finally { setNoteBusy(false); }
  };

  let patientName = study?.patient.name;
  if (!patientName && metadata?.PatientName) {
    try { patientName = utils.formatPN(metadata.PatientName); } catch { patientName = undefined; }
  }
  const patientId = study?.patient.mrn || metadata?.PatientID;
  const examination = study?.examination || metadata?.StudyDescription;
  const modality = study?.modality || metadata?.Modality;
  const viewerUids = imageViewer?.StudyInstanceUIDs || [];
  const matchingSet = Boolean(displaySetService.getActiveDisplaySets()?.some(item => item.StudyInstanceUID === uid));
  let oldViewportVisible = false;
  if (worklist?.previousUid) {
    try {
      oldViewportVisible = !isViewportReadyForNewStudy(
        viewportGridService.getState().viewports,
        (id: string) => displaySetService.getDisplaySetByUID(id), uid, worklist.previousUid
      );
    } catch {
      oldViewportVisible = true;
    }
  }
  const hideOldImages = moving || oldViewportVisible || (Boolean(uid && worklist) && (!viewerUids.includes(uid) || !matchingSet));

  useEffect(() => {
    if (worklist?.previousUid && !hideOldImages)
      setViewerWorklistContext({ ...worklist, previousUid: undefined });
  }, [hideOldImages, worklist?.previousUid]);

  useEffect(() => {
    setLoadTimedOut(false);
    if (!hideOldImages) return;
    const timer = window.setTimeout(() => setLoadTimedOut(true), 20000);
    return () => window.clearTimeout(timer);
  }, [hideOldImages, uid]);

  return <DashboardShell viewer beforeNavigate={beforeNavigate}>
    <div className="mswnh-viewer-study-bar border-input/60 bg-card flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-2">
      <Button type="button" size="sm" onClick={back}>← Back to Worklist</Button>
      <div className="min-w-0 flex-1 px-2">
        <div className="text-foreground truncate text-sm font-semibold">{[patientName, patientId, modality, examination].filter(Boolean).join(' · ') || 'Loading study details…'}</div>
        {position && <div className="text-muted-foreground text-xs">Study {position} of {worklist?.total}</div>}
      </div>
      <Button type="button" size="sm" variant="outline" disabled={!position || position <= 1 || moving} onClick={() => void move(-1)}>Previous Study</Button>
      <Button type="button" size="sm" variant="outline" disabled={!position || !worklist || position >= worklist.total || moving} onClick={() => void move(1)}>Next Study</Button>
      <Button type="button" size="sm" variant="outline" onClick={() => panelService.activatePanel('@mswnh/extension-pacs.panelModule.studyReport', true)}>Report</Button>
    </div>
    {error && <div role="alert" className="bg-destructive/10 text-destructive shrink-0 px-3 py-2 text-sm">{error}</div>}
    <div className="mswnh-integrated-viewer relative min-h-0 flex-1 overflow-hidden">
      {children}
      {hideOldImages && <div role="status" className="bg-background absolute inset-0 z-30 grid place-items-center p-6 text-center text-sm">{loadTimedOut ? 'The study is taking longer than expected to load. Return to the worklist if it remains unavailable.' : 'Loading study images…'}</div>}
    </div>
    <StudyNotesDialog study={pending?.study ?? null} busy={noteBusy} reviewBeforeLaunch
      onAdd={addNote} onClose={() => setPending(null)} onContinue={() => { if (pending) { setMoving(true); finishMove(pending.study, pending.context); } }} />
  </DashboardShell>;
}
