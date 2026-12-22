import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Alert from '@mui/material/Alert';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import { useApi, useCan } from '../../hooks/useApi';
import { useAction, saved } from '../../hooks/useAction';
import { MAX_UPLOAD_BYTES, uploadDocument } from '../../services/uploads';
import { api, download, errorMessage } from '../../services/apiClient';
import { PageTitle, Loading, ErrorState, Empty, Badge, Notice } from '../../components/common/UI';
import { Icon } from '../../components/common/Icon';
import { BusyStatus, Spinner } from '../../components/common/BusyIndicator';
import { DocumentPreview } from '../../components/common/DocumentPreview';
import type { Document, Page, Project } from '../../types';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import AnalysisJobs, { type AnalysisStatus } from './AnalysisJobs';
import AnalyseDocument from './AnalyseDocument';

export function UploadDialog({
  projectId,
  onClose,
  replaces,
}: {
  projectId?: string;
  onClose: () => void;
  replaces?: Document;
}) {
  const projects = useApi<Page<Project>>('/projects', !projectId);
  const [selectedProject, setSelectedProject] = useState(projectId || '');
  const [file, setFile] = useState<File | null>(null);
  const [revision, setRevision] = useState(replaces ? '' : 'A');
  const [drawing, setDrawing] = useState(replaces?.drawingNumber || '');
  const [category, setCategory] = useState(replaces?.category || 'Reference');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [autoAnalyse, setAutoAnalyse] = useState(true);
  return (
    <Dialog
      open
      onClose={() => {
        if (!pending) onClose();
      }}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle>
        Register a document
        <button
          className="icon-button dialog-close"
          aria-label="Close upload"
          onClick={onClose}
          disabled={pending}
        >
          <Icon name="close" />
        </button>
      </DialogTitle>
      <DialogContent>
        <p className="dialog-description">
          Originals stay private and unchanged. New tender revisions are registered as separate
          documents.
        </p>
        {error && <Alert severity="error">{error}</Alert>}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (pending) return;
            if (!file || !selectedProject) {
              setError('Choose a project and a file.');
              return;
            }
            if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
              setError('Choose a file between 1 byte and 512 MB.');
              return;
            }
            setPending(true);
            setUploadProgress(0);
            setError('');
            try {
              const body = new FormData();
              body.append('file', file);
              body.append('revision', revision);
              body.append('drawingNumber', drawing);
              body.append('category', category);
              body.append('autoAnalyse', String(autoAnalyse));
              if (replaces) body.append('replacesId', replaces.id);
              await uploadDocument(selectedProject, body, setUploadProgress);
              await saved(
                autoAnalyse
                  ? 'Source saved. AI will fill the project review fields automatically.'
                  : 'Source saved for manual review.',
              );
              onClose();
            } catch (err) {
              setError(errorMessage(err));
            } finally {
              setPending(false);
            }
          }}
        >
          <fieldset className="upload-fields" disabled={pending}>
            <FormControlLabel
              control={<Checkbox checked={autoAnalyse} onChange={(_, v) => setAutoAnalyse(v)} />}
              label="Read with AI and fill project information automatically"
            />
            <p className="muted small-text">
              PDF drawings and images are read visually. API usage can incur charges; up to 5 PDF
              pages are read visually in each automatic request.
            </p>
            <div className="form-grid">
              {!projectId && (
                <TextField
                  className="field-wide"
                  label="Project"
                  select
                  value={selectedProject}
                  onChange={(e) => setSelectedProject(e.target.value)}
                  required
                >
                  {projects.data?.items.map((p) => (
                    <MenuItem value={p.id} key={p.id}>
                      {p.name}
                    </MenuItem>
                  ))}
                </TextField>
              )}
              <label
                className="dropzone field-wide"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!pending) setFile(e.dataTransfer.files[0] || null);
                }}
              >
                <Icon name="upload" size={30} />
                <strong>{file ? file.name : 'Drop a document here, or browse'}</strong>
                <span>PDF, DOCX, XLSX, PNG, JPG, TXT or EML · up to 512 MB</span>
                <input
                  type="file"
                  aria-label="Choose document"
                  accept=".pdf,.docx,.xlsx,.png,.jpg,.jpeg,.txt,.eml"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>
              <TextField
                label="Revision"
                value={revision}
                onChange={(e) => setRevision(e.target.value)}
                required
                slotProps={{ htmlInput: { maxLength: 40 } }}
              />
              <TextField
                label="Drawing number"
                value={drawing}
                onChange={(e) => setDrawing(e.target.value)}
                slotProps={{ htmlInput: { maxLength: 80 } }}
              />
              <TextField
                label="Document category"
                select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="field-wide"
              >
                {[
                  'Reference',
                  'RFQ',
                  'Architectural drawing',
                  'Reflected ceiling plan',
                  'Fire engineering report',
                  'Specification',
                  'Historical quote',
                ].map((s) => (
                  <MenuItem value={s} key={s}>
                    {s}
                  </MenuItem>
                ))}
              </TextField>
            </div>
          </fieldset>
          <Notice>
            {autoAnalyse
              ? 'After upload, AI reads the source and prepares information for review. Follow its progress in the project.'
              : 'Readable text is extracted after upload. Review scanned documents and images manually.'}
          </Notice>
          {pending && (
            <BusyStatus
              title={
                uploadProgress < 100
                  ? `Uploading document: ${uploadProgress}%`
                  : 'Saving your document…'
              }
              progress={uploadProgress}
            >
              Keep this dialog open until the source is saved.
            </BusyStatus>
          )}
          <div className="dialog-bottom">
            <button type="button" className="button secondary" onClick={onClose} disabled={pending}>
              Cancel
            </button>
            <button className="button" disabled={pending} aria-busy={pending}>
              {pending ? <Spinner /> : <Icon name="upload" size={17} />}
              {pending ? 'Saving document…' : 'Register document'}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
function ReviewDocument({ id, onClose }: { id: string; onClose: () => void }) {
  const query = useApi<Document>(`/documents/${id}`, true, true);
  const [page, setPage] = useState(1);
  const [analyse, setAnalyse] = useState(false);
  const action = useAction();
  const edit = useCan('projects.edit');
  const ai = useApi<AnalysisStatus>('/analysis/status');
  const d = query.data;
  return (
    <Dialog open onClose={onClose} maxWidth="xl" fullWidth>
      <DialogTitle>
        {d?.fileName || 'Document review'}
        <button
          aria-label="Close document review"
          className="icon-button dialog-close"
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </DialogTitle>
      <DialogContent>
        {query.isPending ? (
          <Loading />
        ) : query.error ? (
          <ErrorState error={query.error} />
        ) : (
          d && (
            <>
              <div className="document-review-toolbar">
                <Badge status={d.status} />
                {d.archived && <Badge status="Archived" />}
                <span>
                  Revision {d.revision} · {d.pageCount || '—'} pages / sections
                </span>
                <button
                  className="button secondary small"
                  disabled={action.isPending}
                  onClick={() =>
                    action.mutate(() => download(`/documents/${id}/download`, d.fileName))
                  }
                >
                  <Icon name="download" size={16} />
                  Original
                </button>
                {edit && !d.archived && (
                  <button
                    className="button secondary small"
                    disabled={!ai.data?.configured || action.isPending || d.status === 'Queued'}
                    title={
                      !ai.data?.configured
                        ? 'Configure the server-side AI provider key to enable analysis'
                        : 'Select text or drawing analysis and source pages'
                    }
                    onClick={() => setAnalyse(true)}
                  >
                    <Icon name="sparkle" size={16} />
                    Analyse with AI
                  </button>
                )}
                {analyse && ai.data && (
                  <AnalyseDocument
                    id={id}
                    pageCount={d.pageCount}
                    contentType={d.contentType}
                    currentPage={page}
                    status={ai.data}
                    onClose={() => setAnalyse(false)}
                  />
                )}
                {edit &&
                  d.jobs?.some((j) => j.status === 'Failed') &&
                  !d.archived &&
                  d.status !== 'Queued' && (
                    <button
                      className="text-button"
                      disabled={action.isPending}
                      onClick={() =>
                        action.mutate(async () => {
                          await api.post(`/documents/${id}/retry`);
                          await saved('Text extraction queued for retry.');
                        })
                      }
                    >
                      Retry text extraction
                    </button>
                  )}
                <Link
                  className="button small"
                  to={`/projects/${d.projectId}?tab=facts`}
                  onClick={onClose}
                >
                  Review project facts <Icon name="arrow" size={15} />
                </Link>
              </div>
              {d.autoAnalysisNote && <Notice>{d.autoAnalysisNote}</Notice>}
              <div className="document-split">
                <DocumentPreview
                  path={`/documents/${id}/download`}
                  contentType={d.contentType}
                  title={d.fileName}
                  page={page}
                />
                <div className="extracted-panel">
                  <div className="section-caption">
                    <h3>Source text</h3>
                    <select
                      aria-label="Source page"
                      value={page}
                      onChange={(e) => setPage(Number(e.target.value))}
                    >
                      {d.pages?.map((p) => (
                        <option key={p.pageNumber} value={p.pageNumber}>
                          Page / section {p.pageNumber}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Notice>{d.reviewNote}</Notice>
                  <pre className="source-text">
                    {d.pages?.find((p) => p.pageNumber === page)?.text ||
                      'No readable text is available. Review the original and enter facts manually.'}
                  </pre>
                </div>
              </div>
              <AnalysisJobs projectId={d.projectId} />
            </>
          )
        )}
      </DialogContent>
    </Dialog>
  );
}
function CompareDocuments({
  document,
  documents,
  onClose,
}: {
  document: Document;
  documents: Document[];
  onClose: () => void;
}) {
  const [previous, setPrevious] = useState(document.replacesId || '');
  const query = useApi<{ added: string[]; removed: string[]; note: string }>(
    `/documents/${document.id}/compare/${previous}`,
    !!previous,
  );
  const old = documents.find((d) => d.id === previous);
  return (
    <Dialog open onClose={onClose} maxWidth="xl" fullWidth>
      <DialogTitle>
        Compare document revisions
        <button
          className="icon-button dialog-close"
          aria-label="Close revision comparison"
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </DialogTitle>
      <DialogContent>
        <label>
          Previous source{' '}
          <select
            aria-label="Previous source"
            value={previous}
            onChange={(e) => setPrevious(e.target.value)}
          >
            <option value="">Choose previous revision</option>
            {documents
              .filter((d) => d.projectId === document.projectId && d.id !== document.id)
              .map((d) => (
                <option value={d.id} key={d.id}>
                  {d.fileName} · {d.revision}
                </option>
              ))}
          </select>
        </label>
        {query.error ? (
          <ErrorState error={query.error} />
        ) : previous && query.isPending ? (
          <Loading />
        ) : (
          query.data && (
            <>
              <Notice>{query.data.note}</Notice>
              <div className="document-split">
                <section>
                  <h3>
                    Previous: {old?.fileName} · {old?.revision}
                  </h3>
                  {old && (
                    <DocumentPreview
                      path={`/documents/${old.id}/download`}
                      title={old.fileName}
                      contentType={old.contentType}
                    />
                  )}
                  <h4>Removed text (up to 200 lines)</h4>
                  <pre className="source-text">
                    {query.data.removed.join('\n') || 'No readable text removed.'}
                  </pre>
                </section>
                <section>
                  <h3>
                    Current: {document.fileName} · {document.revision}
                  </h3>
                  <DocumentPreview
                    path={`/documents/${document.id}/download`}
                    title={document.fileName}
                    contentType={document.contentType}
                  />
                  <h4>Added text (up to 200 lines)</h4>
                  <pre className="source-text">
                    {query.data.added.join('\n') || 'No readable text added.'}
                  </pre>
                </section>
              </div>
            </>
          )
        )}
      </DialogContent>
    </Dialog>
  );
}
export default function Documents({ projectId }: { projectId?: string }) {
  const query = useApi<Document[]>(
    '/documents' + (projectId ? '?projectId=' + projectId : ''),
    true,
    true,
  );
  const [upload, setUpload] = useState(false);
  const [replaces, setReplaces] = useState<Document>();
  const [archive, setArchive] = useState<Document | null>(null);
  const [compare, setCompare] = useState<Document | null>(null);
  const [archived, setArchived] = useState(false);
  const [params] = useSearchParams();
  const [review, setReview] = useState<string | null>(params.get('document'));
  const canEdit = useCan('projects.edit');
  const [search, setSearch] = useState('');
  const list = query.data?.filter(
    (d) =>
      (archived || !d.archived) &&
      (d.fileName + ' ' + d.category + ' ' + d.projectName)
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const button = canEdit && (
    <button className="button" onClick={() => setUpload(true)}>
      <Icon name="upload" size={17} />
      Upload document
    </button>
  );
  return (
    <>
      {!projectId ? (
        <PageTitle
          eyebrow="DESIGN & ESTIMATION"
          title="Document library"
          description="Every source. Every revision. Always in context."
          actions={button}
        />
      ) : (
        <div className="section-caption">
          <div>
            <h2>Document register</h2>
            <p className="muted">Originals and revisions, securely stored.</p>
          </div>
          {button}
        </div>
      )}
      <div className="toolbar">
        <div className="search-field">
          <Icon name="search" size={17} />
          <input
            aria-label="Search documents"
            placeholder="Search file name or document type…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <span className="muted">
          {query.error
            ? 'Document count unavailable'
            : query.isPending
              ? 'Loading documents…'
              : `${list?.length} documents`}
        </span>
        <label>
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => setArchived(e.target.checked)}
          />{' '}
          Show archived revisions
        </label>
      </div>
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} />
      ) : (
        <div className="panel table-scroll">
          <table>
            <thead>
              <tr>
                <th>Document</th>
                <th>Category</th>
                <th>Revision</th>
                <th>Review status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list?.map((d) => (
                <tr key={d.id}>
                  <td>
                    <button className="project-cell row-button" onClick={() => setReview(d.id)}>
                      <span className="file-icon">
                        <Icon name="documents" />
                      </span>
                      <span>
                        <strong>{d.fileName}</strong>
                        <small>
                          {d.projectName} · {(d.size / 1024).toFixed(0)} KB
                        </small>
                      </span>
                    </button>
                  </td>
                  <td>{d.category}</td>
                  <td>{d.revision}</td>
                  <td>
                    <Badge status={d.status} />
                    {d.archived && <Badge status="Archived" />}
                  </td>
                  <td>
                    <button
                      className="icon-button"
                      aria-label={`Review ${d.fileName}`}
                      onClick={() => setReview(d.id)}
                    >
                      <Icon name="eye" size={18} />
                    </button>
                    <button
                      className="icon-button"
                      aria-label={`Compare revisions of ${d.fileName}`}
                      onClick={() => setCompare(d)}
                    >
                      <Icon name="history" size={17} />
                    </button>
                    {canEdit && !d.archived && (
                      <>
                        <button
                          className="icon-button"
                          aria-label={`Replace ${d.fileName}`}
                          onClick={() => setReplaces(d)}
                        >
                          <Icon name="upload" size={17} />
                        </button>
                        <button
                          className="icon-button"
                          aria-label={`Archive ${d.fileName}`}
                          onClick={() => setArchive(d)}
                        >
                          <Icon name="trash" size={17} />
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list?.length && (
            <Empty
              title="A place for every source"
              description="Upload your RFQ, drawings or specifications to start a traceable review."
              icon="documents"
            />
          )}
        </div>
      )}
      {projectId && <AnalysisJobs projectId={projectId} />}
      {upload && <UploadDialog projectId={projectId} onClose={() => setUpload(false)} />}
      {review && <ReviewDocument id={review} onClose={() => setReview(null)} />}
      {replaces && (
        <UploadDialog
          projectId={replaces.projectId}
          replaces={replaces}
          onClose={() => setReplaces(undefined)}
        />
      )}
      {compare && (
        <CompareDocuments
          document={compare}
          documents={query.data || []}
          onClose={() => setCompare(null)}
        />
      )}
      {archive && (
        <ConfirmDialog
          title="Archive source document"
          description="The original stays available for audit. Linked facts and quantities must be reviewed against a current source, and existing pricing and approvals will be invalidated."
          onClose={() => setArchive(null)}
          onConfirm={async () => {
            await api.post(`/documents/${archive.id}/archive`);
            await saved('Source archived. Review affected facts and quantities.');
          }}
        />
      )}
    </>
  );
}
