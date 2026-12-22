import { emptySelection } from './selectionDefaults';
import { useState } from 'react';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Alert from '@mui/material/Alert';
import { useApi, useCan } from '../../hooks/useApi';
import { api, errorMessage } from '../../services/apiClient';
import { saved } from '../../hooks/useAction';
import {
  EnquiryCategories,
  type EnquirySelection,
  type SelectionSnapshot,
} from './EnquiryCategories';
import { ErrorState, Loading } from '../common/UI';
import { BusyStatus, Spinner } from '../common/BusyIndicator';

export function ProjectAnalysisSelection({ projectId }: { projectId: string }) {
  const query = useApi<SelectionSnapshot>(`/projects/${projectId}/analysis-selection`, true, true);
  const canEdit = useCan('projects.edit');
  const [draft, setDraft] = useState<{ selection: EnquirySelection; revision: number } | null>(
    null,
  );
  const [pending, setPending] = useState(false);
  const [reanalyse, setReanalyse] = useState(true);
  const [error, setError] = useState('');
  if (query.isPending) return <Loading />;
  if (query.error) return <ErrorState error={query.error} retry={query.refetch} />;
  if (!query.data) return null;
  return (
    <>
      <div className="project-analysis-selection">
        <div>
          <strong>Quotation categories</strong>
          <p>
            {query.data.selection
              ? `${query.data.selection.categories.length} selected · counts and prices follow this selection`
              : 'Choose the systems and services to count and price.'}
          </p>
        </div>
        {canEdit && (
          <button
            className="button secondary"
            onClick={() => {
              setDraft({
                selection: query.data.selection || emptySelection,
                revision: query.data.revision,
              });
              setError('');
            }}
          >
            Choose categories
          </button>
        )}
      </div>
      {draft && (
        <Dialog
          open
          fullWidth
          maxWidth="md"
          onClose={() => !pending && setDraft(null)}
          aria-labelledby="categories-title"
        >
          <DialogTitle id="categories-title">Choose quotation categories</DialogTitle>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (pending) return;
              setPending(true);
              setError('');
              try {
                await api.put(`/projects/${projectId}/analysis-selection`, {
                  expectedRevision: draft.revision,
                  selection: draft.selection,
                  reanalyse,
                });
                await saved(
                  reanalyse
                    ? 'Categories saved. AI will review the current email and files for this selection.'
                    : 'Categories saved. Review quantities or analyse sources for this selection.',
                );
                setDraft(null);
              } catch (e) {
                setError(errorMessage(e));
              } finally {
                setPending(false);
              }
            }}
          >
            <DialogContent>
              {error && <Alert severity="error">{error}</Alert>}
              <EnquiryCategories
                value={draft.selection}
                onChange={(selection) => setDraft({ ...draft, selection })}
                disabled={pending}
              />
              <label className="category-reanalyse">
                <input
                  type="checkbox"
                  checked={reanalyse}
                  disabled={pending}
                  onChange={(e) => setReanalyse(e.target.checked)}
                />
                Analyse current emails and attachments for this selection. Uses your daily AI
                allowance.
              </label>
              {pending && (
                <BusyStatus
                  title={
                    reanalyse
                      ? 'Saving categories and scheduling AI analysis…'
                      : 'Saving quotation categories…'
                  }
                >
                  {reanalyse
                    ? 'The project will show email and attachment analysis progress after saving.'
                    : 'Your existing quantities and prices will be available for review.'}
                </BusyStatus>
              )}
            </DialogContent>
            <DialogActions>
              <button
                className="button secondary"
                type="button"
                disabled={pending}
                onClick={() => setDraft(null)}
              >
                Cancel
              </button>
              <button
                className="button"
                disabled={pending || !draft.selection.categories.length}
                aria-busy={pending}
              >
                {pending && <Spinner />}
                {pending ? 'Saving…' : 'Save categories'}
              </button>
            </DialogActions>
          </form>
        </Dialog>
      )}
    </>
  );
}
