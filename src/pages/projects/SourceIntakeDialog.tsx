import { emptySelection } from '../../components/enquiries/selectionDefaults';
import { useState } from 'react';
import { useApi } from '../../hooks/useApi';
import {
  EnquiryCategories,
  type EnquirySelection,
  type SelectionSnapshot,
} from '../../components/enquiries/EnquiryCategories';
import { useNavigate } from 'react-router-dom';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import TextField from '@mui/material/TextField';
import Alert from '@mui/material/Alert';
import { MAX_UPLOAD_BYTES, uploadDocument } from '../../services/uploads';
import { api, errorMessage } from '../../services/apiClient';
import { saved } from '../../hooks/useAction';
import { Icon } from '../../components/common/Icon';
import { BusyStatus, Spinner } from '../../components/common/BusyIndicator';
import './source-intake.css';

export default function SourceIntakeDialog({
  projectId,
  onClose,
}: {
  projectId?: string;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const existingSelection = useApi<SelectionSnapshot>(
    `/projects/${projectId}/analysis-selection`,
    !!projectId,
  );
  const [selectionDraft, setSelectionDraft] = useState<EnquirySelection | null>(null);
  const selection = selectionDraft ?? existingSelection.data?.selection ?? emptySelection;
  const [selectionSaved, setSelectionSaved] = useState(false);
  const [body, setBody] = useState('');
  const [subject, setSubject] = useState('');
  const [sender, setSender] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [pending, setPending] = useState(false);
  const [progress, setProgress] = useState('');
  const [uploadPercent, setUploadPercent] = useState<number>();
  const [error, setError] = useState('');
  const [destination, setDestination] = useState(projectId || '');
  const [rfqId, setRfqId] = useState('');
  const [emailSaved, setEmailSaved] = useState(false);
  const [uploaded, setUploaded] = useState<string[]>([]);
  return (
    <Dialog
      open
      onClose={() => {
        if (!pending) onClose();
      }}
      fullWidth
      maxWidth="md"
      aria-labelledby="source-intake-title"
    >
      <DialogTitle id="source-intake-title">
        {projectId ? 'Add email & files' : 'Start with a customer enquiry'}
        <button
          className="icon-button dialog-close"
          aria-label="Close enquiry upload"
          disabled={pending}
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </DialogTitle>
      <DialogContent>
        <p className="dialog-description">
          Paste the email, add its files, or do both. AI reads your sources and fills project
          information and draft scope for your review.
        </p>
        {error && <Alert severity="error">{error}</Alert>}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (pending) return;
            setError('');
            if (!selection.categories.length) {
              setError('Select at least one system, sprinkler type or service to analyse.');
              return;
            }
            if (projectId && !existingSelection.data) {
              setError('Load the project categories before saving.');
              return;
            }
            if (!body.trim() && !files.length) {
              setError('Paste an email or choose at least one file.');
              return;
            }
            if (files.length > 10 || files.some((f) => f.size === 0 || f.size > MAX_UPLOAD_BYTES)) {
              setError('Choose up to 10 files, each between 1 byte and 512 MB.');
              return;
            }
            setPending(true);
            setUploadPercent(undefined);
            let id = destination;
            let enquiryId = rfqId;
            try {
              if (!id) {
                setProgress('Creating your project…');
                const response = await api.post<{ id: string; rfqId?: string }>('/projects/start', {
                  emailBody: body,
                  subject,
                  sender: sender || null,
                  selection,
                });
                id = response.data.id;
                setDestination(id);
                setSelectionSaved(true);
                if (response.data.rfqId) {
                  enquiryId = response.data.rfqId;
                  setRfqId(enquiryId);
                }
                setEmailSaved(true);
              }
              if (projectId && !selectionSaved) {
                setProgress('Saving quotation categories…');
                const original = existingSelection.data!.selection;
                const changed =
                  !original ||
                  original.arrangement !== selection.arrangement ||
                  [...original.categories].sort().join('|') !==
                    [...selection.categories].sort().join('|');
                if (changed)
                  await api.put(`/projects/${id}/analysis-selection`, {
                    expectedRevision: existingSelection.data!.revision,
                    selection,
                    reanalyse: true,
                  });
                setSelectionSaved(true);
              }
              if (body.trim() && !emailSaved && (projectId || destination)) {
                setProgress('Saving the customer email…');
                const rfqs = (await api.get<{ revision: number }[]>(`/projects/${id}/rfqs`)).data;
                // Headerless pasted emails are saved as a source when no sender is supplied.
                if (sender) {
                  const enquiry = await api.post<{ id: string }>(`/projects/${id}/rfqs`, {
                    subject: subject || 'Customer enquiry',
                    sender,
                    body,
                    revision: Math.max(0, ...rfqs.map((r) => r.revision)) + 1,
                    autoAnalyse: true,
                  });
                  enquiryId = enquiry.data.id;
                  setRfqId(enquiryId);
                } else {
                  const data = new FormData();
                  data.append(
                    'file',
                    new File(
                      [`Subject: ${subject}\nFrom: ${sender}\n\n${body}`],
                      `customer-email-${Date.now()}.txt`,
                      { type: 'text/plain' },
                    ),
                  );
                  data.append('category', 'RFQ');
                  data.append('autoAnalyse', 'true');
                  await uploadDocument(id, data);
                }
                setEmailSaved(true);
              }
              const completed = [...uploaded];
              for (const [index, file] of files.entries()) {
                const key = `${file.name}:${file.size}:${file.lastModified}`;
                if (completed.includes(key)) continue;
                setProgress(`Saving file ${index + 1} of ${files.length}…`);
                const data = new FormData();
                data.append('file', file);
                if (enquiryId) data.append('rfqId', enquiryId);
                data.append('autoAnalyse', 'true');
                setUploadPercent(undefined);
                await uploadDocument(id, data, (percent) => {
                  setUploadPercent(percent);
                  setProgress(
                    percent < 100
                      ? `Uploading file ${index + 1} of ${files.length}: ${percent}%`
                      : `Saving file ${index + 1} of ${files.length}…`,
                  );
                });
                completed.push(key);
                setUploaded([...completed]);
              }
              setUploadPercent(undefined);
              setProgress('Finishing source registration…');
              await saved('Sources saved. AI is filling the project information.');
              onClose();
              navigate(`/projects/${id}`);
            } catch (e) {
              setError(
                `${errorMessage(e)}${id ? ' Your project and any completed uploads are saved. Retry the remaining files or open the project.' : ''}`,
              );
            } finally {
              setPending(false);
              setProgress('');
              setUploadPercent(undefined);
            }
          }}
        >
          <div className="intake-layout">
            <div className="intake-email">
              <div className="intake-section-label">
                <Icon name="email" />
                <h3>Customer email</h3>
                <span>Optional</span>
              </div>
              <TextField
                label="Email subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                disabled={pending || emailSaved}
                slotProps={{ htmlInput: { maxLength: 300 } }}
              />
              <TextField
                label="Sender email"
                type="email"
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                disabled={pending || emailSaved}
                helperText="If the address is in the email, you can leave this blank."
              />
              <TextField
                label="Paste email content"
                multiline
                minRows={8}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                disabled={pending || emailSaved}
                slotProps={{ htmlInput: { maxLength: 50000 } }}
              />
            </div>
            <div className="intake-files">
              <div className="intake-section-label">
                <Icon name="documents" />
                <h3>Attachments</h3>
                <span>Optional</span>
              </div>
              <label
                className="source-dropzone"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!pending) setFiles((old) => [...old, ...Array.from(e.dataTransfer.files)]);
                }}
              >
                <span className="intake-art">
                  <Icon name="scan" size={42} />
                </span>
                <strong>Drop your files here</strong>
                <span>or choose files</span>
                <small>PDF, email (.eml), Word, Excel, images or text · up to 512 MB each</small>
                <input
                  type="file"
                  aria-label="Choose enquiry files"
                  multiple
                  disabled={pending}
                  accept=".pdf,.eml,.docx,.xlsx,.png,.jpg,.jpeg,.txt"
                  onChange={(e) => setFiles((old) => [...old, ...Array.from(e.target.files || [])])}
                />
              </label>
              <ul className="intake-file-list">
                {files.map((file, index) => (
                  <li key={`${file.name}-${index}`}>
                    <Icon name="documents" size={18} />
                    <span>
                      {file.name}
                      <small>{(file.size / 1024).toFixed(0)} KB</small>
                    </span>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Remove ${file.name}`}
                      disabled={pending || uploaded.length > 0}
                      onClick={() => setFiles(files.filter((_, i) => i !== index))}
                    >
                      <Icon name="close" size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          {existingSelection.error && (
            <Alert severity="error">{errorMessage(existingSelection.error)}</Alert>
          )}
          <EnquiryCategories
            value={selection}
            onChange={setSelectionDraft}
            disabled={pending || selectionSaved}
          />
          <div className="automation-explainer">
            <Icon name="autofill" />
            <p>
              <strong>AI prepares. You review.</strong> Project details, source evidence, drawing
              quantities and missing-information questions fill in automatically. You confirm the
              results, adjust quantities and enter category prices or fixed fees. API usage can
              incur charges; large files may need selected-page review.
            </p>
          </div>
          {pending && (
            <BusyStatus title={progress || 'Saving your enquiry…'} progress={uploadPercent}>
              Keep this dialog open while your sources are saved. AI reading and analysis continue
              in the project, where you can follow their progress.
            </BusyStatus>
          )}
          <div className="intake-actions">
            {destination && !projectId && error && (
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  onClose();
                  navigate(`/projects/${destination}`);
                }}
              >
                Open saved project
              </button>
            )}
            <button type="button" className="button secondary" disabled={pending} onClick={onClose}>
              Cancel
            </button>
            <button
              className="button"
              disabled={pending || (!!projectId && !existingSelection.data)}
              aria-busy={pending}
            >
              {pending ? <Spinner /> : <Icon name="sparkle" size={18} />}
              {pending
                ? 'Saving sources…'
                : destination && error
                  ? 'Retry remaining uploads'
                  : 'Save & fill with AI'}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
