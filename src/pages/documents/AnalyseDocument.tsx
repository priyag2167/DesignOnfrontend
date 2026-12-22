import { FormDialog } from '../../components/forms/FormDialog';
import { api } from '../../services/apiClient';
import { saved } from '../../hooks/useAction';
import type { AnalysisStatus } from './AnalysisJobs';

export default function AnalyseDocument({
  id,
  pageCount,
  contentType,
  currentPage,
  status,
  onClose,
}: {
  id: string;
  pageCount: number;
  contentType: string;
  currentPage: number;
  status: AnalysisStatus;
  onClose: () => void;
}) {
  const visual = ['application/pdf', 'image/png', 'image/jpeg'].includes(contentType);
  return (
    <FormDialog
      title="Analyse source with AI"
      description={`${status.provider}: ${status.model} for extracted text; ${status.visionModel} for drawing pages. Selected content is sent to the configured provider and can incur API charges. Every result requires human review.`}
      fields={[
        {
          name: 'mode',
          label: 'Analysis type',
          type: 'select',
          required: true,
          options: [
            { value: 'Text', label: 'Extracted text — project requirements' },
            ...(visual ? [{ value: 'Vision', label: 'Drawing pages — visual review' }] : []),
          ],
        },
        {
          name: 'pages',
          label: 'Original source pages / sections',
          required: true,
          hint: `Enter page numbers separated by commas, for example 1,2. Available: 1–${pageCount}. Maximum 40 text pages or 5 drawing pages.`,
        },
      ]}
      initial={{
        mode: contentType.startsWith('image/') ? 'Vision' : 'Text',
        pages: String(currentPage),
      }}
      submitLabel="Queue analysis"
      submitPendingLabel="Queuing analysis…"
      onClose={onClose}
      onSubmit={async (values) => {
        const parts = String(values.pages)
          .split(',')
          .map((p) => p.trim());
        if (parts.some((p) => !/^\d+$/.test(p)))
          throw new Error('Enter original page numbers separated by commas.');
        const pages = [...new Set(parts.map(Number))].sort((a, b) => a - b);
        const limit = values.mode === 'Vision' ? 5 : 40;
        if (pages.length > limit || pages.some((p) => p < 1 || p > pageCount))
          throw new Error(`Select 1–${limit} valid source pages.`);
        await api.post(`/documents/${id}/analyse`, { mode: values.mode, pages });
        await saved(
          'Analysis queued. Existing identical requests are reused; all findings require review.',
        );
      }}
    />
  );
}
