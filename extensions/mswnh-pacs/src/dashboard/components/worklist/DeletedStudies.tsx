import React, { useEffect, useState } from 'react';
import { Button } from '@ohif/ui-next';
import type { Study } from '../../models';
import { formatKampalaDateTime } from '../../utils/formatDashboardDate';
import { useDialogAccessibility } from '../../hooks/useDialogAccessibility';

type Preview = { patientName: string; examination: string; modality: string;
  dateReceived: string; dateReported: string | null; archiveAvailable: boolean; archiveSizeBytes: number | null };
type Deleted = { studyInstanceUid: string; patientName: string; procedureName: string;
  modality: string; archiveDeletedAt: string | null; deletionRequestedAt: string };
type Details = { study: Deleted; report: Record<string, unknown> | null;
  notes: { noteType: string; noteText: string; createdAt: string }[];
  history: { action: string; actorName: string | null; occurredAt: string }[];
  noteHistory: { action: string; actorName: string | null; occurredAt: string; noteText: string }[];
  reportHistory: { action: string; actorName: string | null; occurredAt: string; findings: string; conclusion: string }[] };

async function request(path: string, token: string, options: RequestInit = {}) {
  const base = (window.config?.workflowApi?.baseUrl || '').replace(/\/$/, '');
  const response = await fetch(`${base}${path}`, { ...options,
    headers: { Authorization: `Bearer ${token}`, ...options.headers } });
  if (!response.ok) {
    const problem = await response.json().catch(() => ({}));
    throw new Error(problem.detail || problem.title || `Request failed (${response.status})`);
  }
  return response.status === 204 ? null : response.json();
}

export function DeleteStudyDialog({ study, token, onClose, onChanged }: {
  study: Study | null; token: string; onClose: () => void; onChanged: () => void;
}) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [password, setPassword] = useState('');
  const [rejectionCode, setRejectionCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const dialog = useDialogAccessibility<HTMLElement>(Boolean(study), () => { if (!busy) onClose(); });
  useEffect(() => {
    setPreview(null); setPassword(''); setRejectionCode(''); setError('');
    if (!study) return;
    let active = true;
    request(`/api/administration/studies/${encodeURIComponent(study.id)}/deletion-preview`, token)
      .then(value => { if (active) setPreview(value); })
      .catch(reason => { if (active) setError(reason.message); });
    return () => { active = false; };
  }, [study?.id, token]);
  if (!study) return null;
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!study.version || !password || busy) return;
    setBusy(true); setError('');
    try {
      await request(`/api/administration/deleted-studies/${encodeURIComponent(study.id)}`, token, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, version: study.version, rejectionCode: rejectionCode || null,
          archiveMustBeMissing: preview?.archiveAvailable === false }),
      });
      setPassword(''); onClose(); onChanged();
    } catch (reason) {
      setPassword(''); setError(reason instanceof Error ? reason.message : 'Deletion failed.');
      onChanged();
    } finally { setBusy(false); }
  };
  const fields = preview && [
    ['Patient name', preview.patientName], ['Examination', preview.examination],
    ['Modality', preview.modality], ['Date received', formatKampalaDateTime(preview.dateReceived)],
    ['Date reported', preview.dateReported ? formatKampalaDateTime(preview.dateReported) : 'Not reported'],
    ['Archive size', preview.archiveSizeBytes == null ? 'Not available' : `${(preview.archiveSizeBytes / 1048576).toFixed(2)} MB`],
  ];
  return <div className="bg-black/65 fixed inset-0 z-[120] grid place-items-center p-4" onMouseDown={() => !busy && onClose()}>
    <section ref={dialog.dialogRef} role="dialog" aria-modal="true" aria-label="Delete study" tabIndex={-1}
      onKeyDown={dialog.onKeyDown} onMouseDown={event => event.stopPropagation()}
      className="bg-background border-input max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl border p-5 shadow-2xl">
      <h2 className="text-foreground text-lg font-semibold">Delete study</h2>
      <p className="text-muted-foreground mt-2 text-sm">{preview?.archiveAvailable === false
        ? 'This study is no longer in the archive. Confirm to clear it from the worklist. Its report, notes and audit history will remain available to administrators.'
        : 'Images will be permanently removed from the archive. Reports, notes and audit history will remain available to administrators.'}</p>
      {!preview && !error && <p className="mt-4">Loading study details…</p>}
      {fields && <dl className="mt-4 grid grid-cols-2 gap-4">{fields.map(([label, value]) =>
        <div key={label}><dt className="text-muted-foreground text-xs uppercase">{label}</dt><dd className="text-foreground mt-1 text-sm">{value || 'Not available'}</dd></div>)}</dl>}
      <form onSubmit={event => void submit(event)} className="mt-5 space-y-4">
        {preview?.archiveAvailable !== false && <label className="text-foreground grid gap-1 text-sm">Archive rejection reason (if applicable)
          <select value={rejectionCode} onChange={event => setRejectionCode(event.target.value)} className="border-input bg-background rounded-md border p-2">
            <option value="">No rejection reason — request direct deletion</option>
            <option value="113001">Rejected for quality reasons</option>
            <option value="113037">Rejected for patient safety reasons</option>
            <option value="113038">Incorrect modality worklist entry</option>
            <option value="113039">Data retention policy expired</option>
          </select>
          <span className="text-muted-foreground text-xs">Choose a reason only if it applies. Some archives require rejection before deletion.</span>
        </label>}
        <label className="text-foreground grid gap-1 text-sm">Confirm your password
          <input type="password" autoComplete="current-password" value={password}
            onChange={event => setPassword(event.target.value)} className="border-input bg-background rounded-md border p-2" />
        </label>
        {error && <p role="alert" className="text-destructive text-sm">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={!preview || !password || !study.version || busy}>{busy ? 'Processing…' : preview?.archiveAvailable === false ? 'Clear from worklist' : 'Delete Study'}</Button></div>
      </form>
    </section>
  </div>;
}

export function DeletedStudies({ token, onClose }: { token: string; onClose: () => void }) {
  const [items, setItems] = useState<Deleted[]>([]);
  const [details, setDetails] = useState<Details | null>(null);
  const [error, setError] = useState('');
  const [retryPassword, setRetryPassword] = useState('');
  const [retryRejectionCode, setRetryRejectionCode] = useState('');
  const [retrying, setRetrying] = useState(false);
  const [search, setSearch] = useState('');
  const dialog = useDialogAccessibility<HTMLElement>(true, onClose);
  useEffect(() => { request('/api/administration/deleted-studies', token).then(setItems).catch(e => setError(e.message)); }, [token]);
  return <div className="bg-black/65 fixed inset-0 z-[120] grid place-items-center p-4" onMouseDown={onClose}>
    <section ref={dialog.dialogRef} role="dialog" aria-modal="true" aria-label="Deleted studies" tabIndex={-1} onKeyDown={dialog.onKeyDown}
      onMouseDown={event => event.stopPropagation()} className="bg-background border-input max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-xl border p-5 shadow-2xl">
      <div className="flex justify-between"><h2 className="text-lg font-semibold">Deleted studies</h2><Button variant="outline" onClick={onClose}>Close</Button></div>
      <form className="mt-4 flex gap-2" onSubmit={event => {
        event.preventDefault(); setError(''); setDetails(null);
        void request(`/api/administration/deleted-studies?search=${encodeURIComponent(search)}`, token).then(setItems).catch(e => setError(e.message));
      }}><input aria-label="Search deleted studies" placeholder="Patient name, ID, or study UID" value={search} onChange={e => setSearch(e.target.value)} className="border-input bg-background w-full rounded border p-2" />
        <Button type="submit" variant="outline">Search</Button></form>
      {error && <p role="alert" className="text-destructive mt-3">{error}</p>}
      {!items.length && !error && <p className="text-muted-foreground mt-4">No deleted studies found.</p>}
      <div className="mt-4 space-y-2">{items.map(item => <button key={item.studyInstanceUid} type="button"
        className="border-input block w-full rounded border p-3 text-left" onClick={() => {
          setError(''); setRetryPassword(''); setRetryRejectionCode(''); void request(`/api/administration/deleted-studies/${encodeURIComponent(item.studyInstanceUid)}`, token).then(setDetails).catch(e => setError(e.message));
        }}><strong>{item.patientName}</strong> · {item.procedureName} · {item.modality} · {item.archiveDeletedAt ? 'Deleted' : 'Deletion needs review'}</button>)}</div>
      {details && <div className="mt-5 space-y-4"><h3 className="text-lg font-semibold">{details.study.patientName}: retained records</h3>
        {!details.study.archiveDeletedAt && <form className="space-y-2 rounded border border-orange-400/50 p-3" onSubmit={event => {
          event.preventDefault(); setRetrying(true); setError('');
          void request(`/api/administration/deleted-studies/${encodeURIComponent(details.study.studyInstanceUid)}/retry`, token, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: retryPassword, rejectionCode: retryRejectionCode || null }),
          }).then(async () => { setRetryPassword(''); setDetails(await request(`/api/administration/deleted-studies/${encodeURIComponent(details.study.studyInstanceUid)}`, token)); setItems(await request('/api/administration/deleted-studies', token)); })
            .catch(e => { setRetryPassword(''); setError(e.message); }).finally(() => setRetrying(false));
        }}><p>Archive deletion needs review. Select an applicable reason if the archive requires rejection before deletion, then confirm your password to retry.</p>
          <label className="text-foreground grid gap-1 text-sm">Archive rejection reason
            <select value={retryRejectionCode} onChange={event => setRetryRejectionCode(event.target.value)} className="border-input bg-background rounded-md border p-2">
              <option value="">Keep previous reason or retry direct deletion</option>
              <option value="113001">Rejected for quality reasons</option>
              <option value="113037">Rejected for patient safety reasons</option>
              <option value="113038">Incorrect modality worklist entry</option>
              <option value="113039">Data retention policy expired</option>
            </select>
            <span className="text-muted-foreground text-xs">Choose a reason only if it accurately applies to this study.</span>
          </label>
          <input aria-label="Confirm your password to retry" type="password" autoComplete="current-password" value={retryPassword} onChange={e => setRetryPassword(e.target.value)} className="border-input bg-background rounded border p-2" />
          <Button type="submit" disabled={!retryPassword || retrying}>{retrying ? 'Retrying…' : 'Retry deletion'}</Button></form>}
        <section><h4 className="font-semibold">Report</h4>{details.report ? Object.entries(details.report).filter(([, value]) => value != null && value !== '').map(([key, value]) => <p key={key} className="mt-2 whitespace-pre-wrap text-sm"><strong>{key}: </strong>{String(value)}</p>) : <p>No report.</p>}</section>
        <section><h4 className="font-semibold">Notes</h4>{details.notes.length ? details.notes.map((note, i) => <p key={i} className="mt-2 whitespace-pre-wrap text-sm"><strong>{note.noteType}: </strong>{note.noteText}</p>) : <p>No notes.</p>}</section>
        <section><h4 className="font-semibold">Workflow history</h4>{details.history.map((entry, i) => <p key={i} className="mt-1 text-sm">{entry.action} · {entry.actorName || 'System'} · {formatKampalaDateTime(entry.occurredAt)}</p>)}</section>
        <section><h4 className="font-semibold">Note history</h4>{details.noteHistory.map((entry, i) => <p key={i} className="mt-1 whitespace-pre-wrap text-sm">{entry.action} · {entry.actorName || 'System'} · {formatKampalaDateTime(entry.occurredAt)}: {entry.noteText}</p>)}</section>
        <section><h4 className="font-semibold">Report history</h4>{details.reportHistory.map((entry, i) => <p key={i} className="mt-1 whitespace-pre-wrap text-sm">{entry.action} · {entry.actorName || 'System'} · {formatKampalaDateTime(entry.occurredAt)}: {entry.findings} {entry.conclusion}</p>)}</section>
      </div>}
    </section>
  </div>;
}
