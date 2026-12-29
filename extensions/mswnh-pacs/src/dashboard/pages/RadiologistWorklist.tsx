import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Icons, useUserAuthentication } from '@ohif/ui-next';
import { useNavigate } from 'react-router-dom';

import {
  ConfirmationDialog,
  StudyDetailsDrawer,
  StudyNotesDialog,
  WorklistFilters,
  WorklistPagination,
  WorklistQuickFilters,
  WorklistTable,
  type StudyActionHandlers,
} from '../components/worklist';
import { useDashboardContext } from '../context/DashboardProvider';
import { useDialogAccessibility } from '../hooks/useDialogAccessibility';
import { useWorklist } from '../hooks/useWorklist';
import { mockRadiologists, MOCK_CURRENT_RADIOLOGIST_ID } from '../mock';
import type { Study, StudyNote, StudyPriority, StudySortField } from '../models';
import { getViewerLaunchUrl } from '../utils/getViewerLaunchUrl';
import { setViewerWorklistContext, takeViewerWorklistContext } from '../utils/viewerWorklistContext';
import { DeleteStudyDialog, DeletedStudies } from '../components/worklist/DeletedStudies';

function getUserIdentity(user: any): { id: string | null; name: string } {
  let claims = user?.profile || user || {};
  if (!claims.sub && typeof user?.access_token === 'string') {
    try {
      const rawPayload = user.access_token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/');
      const payload = rawPayload.padEnd(Math.ceil(rawPayload.length / 4) * 4, '=');
      claims = { ...claims, ...JSON.parse(window.atob(payload)) };
    } catch {
      // A malformed token is handled by the API; it must not enable ownership actions here.
    }
  }
  return {
    id: claims.sub || null,
    name:
      claims.name ||
      [claims.given_name, claims.family_name].filter(Boolean).join(' ') ||
      'Name not configured',
  };
}

export function RadiologistWorklist() {
  const navigate = useNavigate();
  const { services, demoRole } = useDashboardContext();
  const [{ user }] = useUserAuthentication() as any;
  const currentUser = useMemo(() => {
    if (services?.dataSource === 'MOCK') {
      return {
        id: MOCK_CURRENT_RADIOLOGIST_ID,
        name:
          mockRadiologists.find(candidate => candidate.id === MOCK_CURRENT_RADIOLOGIST_ID)?.name ||
          'Current user',
      };
    }
    return getUserIdentity(user);
  }, [services?.dataSource, user]);
  const worklist = useWorklist();
  const [selectedStudy, setSelectedStudy] = useState<Study | null>(null);
  const [notesStudy, setNotesStudy] = useState<Study | null>(null);
  const [deleteStudy, setDeleteStudy] = useState<Study | null>(null);
  const [showDeletedStudies, setShowDeletedStudies] = useState(false);
  const [pendingViewerStudy, setPendingViewerStudy] = useState<Study | null>(null);
  const [priorityStudy, setPriorityStudy] = useState<Study | null>(null);
  const [nextPriority, setNextPriority] = useState<StudyPriority>('ROUTINE');
  const [priorityReason, setPriorityReason] = useState('');
  const [busyStudyId, setBusyStudyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    if (worklist.loading) return;
    const previous = takeViewerWorklistContext();
    if (!previous) return;
    const main = document.getElementById('dashboard-main-content');
    if (main) window.requestAnimationFrame(() => { main.scrollTop = previous.scrollTop; });
  }, [worklist.loading]);
  const [confirmation, setConfirmation] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    action: () => void;
  } | null>(null);
  const priorityDialog = useDialogAccessibility<HTMLFormElement>(Boolean(priorityStudy), () =>
    setPriorityStudy(null)
  );

  const loadSelectedStudy = useCallback(async () => {
    if (!services || !worklist.selectedStudyId) {
      setSelectedStudy(null);
      return;
    }
    setSelectedStudy(await services.worklist.getStudy(worklist.selectedStudyId));
  }, [services, worklist.selectedStudyId]);

  useEffect(() => {
    void loadSelectedStudy();
  }, [loadSelectedStudy, worklist.studies]);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 4500);
  }, []);

  const runAction = useCallback(
    async (study: Study, action: () => Promise<Study>, success: string) => {
      setBusyStudyId(study.id);
      try {
        const updated = await action();
        setSelectedStudy(current => (current?.id === updated.id ? updated : current));
        setNotesStudy(current => (current?.id === updated.id ? updated : current));
        showNotice(success);
        await worklist.refresh();
        return updated;
      } catch (error) {
        showNotice(error instanceof Error ? error.message : 'The study could not be updated.');
        return null;
      } finally {
        setBusyStudyId(null);
      }
    },
    [showNotice, worklist]
  );

  const launchStudy = useCallback(
    (study: Study) => {
      const launchUrl = getViewerLaunchUrl(study);
      if (!launchUrl) {
        showNotice('This workflow record is not linked to an archived DICOM study.');
        return;
      }
      const params = new URLSearchParams(window.location.search);
      params.set('study', study.studyInstanceUid);
      setViewerWorklistContext({
        currentUid: study.studyInstanceUid,
        studyUids: worklist.studies.map(item => item.studyInstanceUid),
        query: worklist.query,
        page: worklist.filters.page,
        pageSize: worklist.filters.pageSize,
        total: worklist.total,
        returnSearch: `?${params.toString()}`,
        scrollTop: document.getElementById('dashboard-main-content')?.scrollTop ?? 0,
      });
      navigate(launchUrl);
    },
    [navigate, showNotice, worklist.studies, worklist.query, worklist.filters.page, worklist.filters.pageSize, worklist.total]
  );

  const openStudyInViewer = useCallback(
    (study: Study, startReporting = false) => {
      void (async () => {
        let current = study;
        if (startReporting) {
          const reviewing = await runAction(
            current,
            () => services!.worklist.startReporting(current.id),
            'Reporting started.'
          );
          if (!reviewing) {
            return;
          }
          current = reviewing;
        }

        const opened = await runAction(
          current,
          () => services!.worklist.openStudy(current.id),
          'Study-open event recorded.'
        );
        if (!opened) {
          return;
        }
        if (opened.notes.some(note => note.popupOnOpen)) {
          setNotesStudy(opened);
          setPendingViewerStudy(opened);
        } else {
          launchStudy(opened);
        }
      })();
    },
    [launchStudy, runAction, services]
  );

  const handlers = useMemo<StudyActionHandlers>(
    () => ({
      onAssign: study => {
        const assignedToAnother = Boolean(
          study.assignedRadiologistId && study.assignedRadiologistId !== currentUser.id
        );
        const assign = () =>
          void runAction(
            study,
            () =>
              assignedToAnother && demoRole === 'PACS_ADMIN' && currentUser.id
                ? services!.worklist.assign(study.id, currentUser.id, currentUser.name)
                : services!.worklist.assignToMe(study.id),
            'Study assigned to you.'
          );
        if (assignedToAnother && demoRole === 'PACS_ADMIN') {
          setConfirmation({
            title: 'Reassign this study to yourself?',
            description: `This will replace ${study.assignedRadiologistName || 'the current assignee'} with ${currentUser.name}.`,
            confirmLabel: 'Assign to Me',
            action: assign,
          });
          return;
        }
        assign();
      },
      onReserve: study =>
        void runAction(
          study,
          () => services!.worklist.reserve(study.id),
          'Study reserved for 15 minutes.'
        ),
      onRelease: study =>
        void runAction(
          study,
          () => services!.worklist.releaseReservation(study.id),
          'Reservation released.'
        ),
      onStartReporting: study => openStudyInViewer(study, true),
      onMarkReported: study =>
        setConfirmation({
          title: 'Mark report as completed?',
          description: `This will move ${study.patient.name}'s examination to Reported.`,
          confirmLabel: 'Mark Reported',
          action: () =>
            void runAction(
              study,
              () => services!.worklist.markReported(study.id),
              'Study marked Reported.'
            ),
        }),
      onMarkVerified: study =>
        setConfirmation({
          title: 'Verify this report?',
          description: `This will mark ${study.patient.name}'s report as verified.`,
          confirmLabel: 'Mark Verified',
          action: () =>
            void runAction(
              study,
              () => services!.worklist.markVerified(study.id),
              'Report marked Verified.'
            ),
        }),
      onChangePriority: study => {
        setPriorityStudy(study);
        setNextPriority(study.priority);
        setPriorityReason('');
      },
      onOpenNotes: study => {
        setNotesStudy(study);
        setPendingViewerStudy(null);
      },
      onOpenViewer: study => openStudyInViewer(study),
    }),
    [currentUser, demoRole, openStudyInViewer, runAction, services]
  );

  const sort = (field: StudySortField) => {
    worklist.updateFilters({
      sortBy: field,
      sortDirection:
        worklist.filters.sortBy === field && worklist.filters.sortDirection === 'asc'
          ? 'desc'
          : 'asc',
    });
  };

  const addNote = async (input: Pick<StudyNote, 'type' | 'text' | 'popupOnOpen'>) => {
    if (!services || !notesStudy) return;
    setBusyStudyId(notesStudy.id);
    try {
      await services.worklist.addStudyNote(notesStudy.id, input);
      const updated = await services.worklist.getStudy(notesStudy.id);
      setNotesStudy(updated);
      if (updated) setSelectedStudy(current => (current?.id === updated.id ? updated : current));
      await worklist.refresh();
      showNotice('Study note added.');
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'The note could not be added.');
    } finally {
      setBusyStudyId(null);
    }
  };

  if (!services)
    return <div className="text-foreground p-6">The worklist service is unavailable.</div>;

  return (
    <div className="mx-auto max-w-[1900px] space-y-4 p-3 sm:p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-foreground text-2xl font-semibold">Radiologist Worklist</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Prioritised reporting queue · Africa/Kampala time
          </p>
        </div>
        <div className="flex items-center gap-2">
          {demoRole === 'PACS_ADMIN' && services.dataSource !== 'MOCK' && (
            <Button type="button" variant="outline" onClick={() => setShowDeletedStudies(true)}>Deleted Studies</Button>
          )}
          {notice && (
            <span
              role="status"
              className="border-primary/30 bg-primary/10 text-primary max-w-xl rounded-full border px-3 py-1.5 text-xs"
            >
              {notice}
            </span>
          )}
        </div>
      </div>

      <WorklistFilters
        filters={worklist.filters}
        onChange={worklist.updateFilters}
        onReset={worklist.resetFilters}
      />
      <WorklistQuickFilters
        active={worklist.filters.quickFilters}
        onToggle={worklist.toggleQuickFilter}
      />

      {worklist.error ? (
        <div
          role="alert"
          className="border-destructive/50 bg-destructive/10 rounded-xl border p-6 text-center"
        >
          <p className="text-foreground">{worklist.error.message}</p>
          <Button
            type="button"
            className="mt-3"
            onClick={() => void worklist.refresh()}
          >
            Try again
          </Button>
        </div>
      ) : (
        <div className="relative">
          {worklist.loading && (
            <div
              role="status"
              aria-live="polite"
              aria-label="Updating worklist"
              className="bg-background/60 absolute inset-0 z-10 grid place-items-center rounded-xl"
            >
              <Icons.LoadingSpinner className="text-primary h-6 w-6 animate-spin" />
              <span className="sr-only">Updating worklist</span>
            </div>
          )}
          <WorklistTable
            studies={worklist.studies}
            selectedStudyId={worklist.selectedStudyId}
            radiologists={mockRadiologists}
            role={demoRole}
            busyStudyId={busyStudyId}
            sortBy={worklist.filters.sortBy}
            sortDirection={worklist.filters.sortDirection}
            onSort={sort}
            onSelect={study => worklist.selectStudy(study.id)}
            handlers={handlers}
          />
          <WorklistPagination
            page={worklist.filters.page}
            pageCount={worklist.pageCount}
            total={worklist.total}
            pageSize={worklist.filters.pageSize}
            onPageChange={page => worklist.updateFilters({ page })}
          />
        </div>
      )}

      <StudyDetailsDrawer
        study={selectedStudy}
        radiologists={mockRadiologists}
        role={demoRole}
        currentUserId={currentUser.id}
        busy={busyStudyId === selectedStudy?.id}
        handlers={handlers}
        onDelete={setDeleteStudy}
        onClose={() => worklist.selectStudy(null)}
      />
      {demoRole === 'PACS_ADMIN' && <DeleteStudyDialog study={deleteStudy} token={user?.access_token || ''}
        onClose={() => setDeleteStudy(null)} onChanged={() => {
          worklist.selectStudy(null); void worklist.refresh();
        }} />}
      {demoRole === 'PACS_ADMIN' && showDeletedStudies && <DeletedStudies token={user?.access_token || ''}
        onClose={() => setShowDeletedStudies(false)} />}
      <StudyNotesDialog
        study={notesStudy}
        busy={busyStudyId === notesStudy?.id}
        reviewBeforeLaunch={Boolean(pendingViewerStudy)}
        onAdd={addNote}
        onContinue={() => {
          if (pendingViewerStudy) launchStudy(pendingViewerStudy);
          setPendingViewerStudy(null);
          setNotesStudy(null);
        }}
        onClose={() => {
          setNotesStudy(null);
          setPendingViewerStudy(null);
        }}
      />

      <ConfirmationDialog
        open={Boolean(confirmation)}
        title={confirmation?.title ?? ''}
        description={confirmation?.description ?? ''}
        confirmLabel={confirmation?.confirmLabel ?? 'Confirm'}
        onClose={() => setConfirmation(null)}
        onConfirm={() => {
          const action = confirmation?.action;
          setConfirmation(null);
          action?.();
        }}
      />

      {priorityStudy && (
        <div
          className="bg-black/65 fixed inset-0 z-[120] grid place-items-center p-4"
          role="presentation"
          onMouseDown={() => setPriorityStudy(null)}
        >
          <form
            ref={priorityDialog.dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="change-priority-title"
            tabIndex={-1}
            onKeyDown={priorityDialog.onKeyDown}
            className="bg-background border-input w-full max-w-md space-y-4 rounded-xl border p-5 shadow-2xl"
            onMouseDown={event => event.stopPropagation()}
            onSubmit={event => {
              event.preventDefault();
              const study = priorityStudy;
              void runAction(
                study,
                () => services.worklist.changePriority(study.id, nextPriority, priorityReason),
                'Study priority updated.'
              ).then(updated => {
                if (updated) setPriorityStudy(null);
              });
            }}
          >
            <div>
              <h2
                id="change-priority-title"
                className="text-foreground text-lg font-semibold"
              >
                Change priority
              </h2>
              <p className="text-muted-foreground mt-1 text-sm">
                {priorityStudy.patient.name} · {priorityStudy.examination}
              </p>
            </div>
            <label className="text-foreground grid gap-1 text-sm">
              Priority
              <select
                value={nextPriority}
                onChange={event => setNextPriority(event.target.value as StudyPriority)}
                className="border-input bg-background h-9 rounded-md border px-2"
              >
                <option value="EMERGENCY">Emergency</option>
                <option value="URGENT">Urgent</option>
                <option value="ROUTINE">Routine</option>
              </select>
            </label>
            <label className="text-foreground grid gap-1 text-sm">
              Reason
              <textarea
                rows={3}
                value={priorityReason}
                onChange={event => setPriorityReason(event.target.value)}
                placeholder="Required when changing to or from Emergency"
                className="border-input bg-background rounded-md border p-2"
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setPriorityStudy(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={busyStudyId === priorityStudy.id}
              >
                Save priority
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
