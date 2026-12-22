import { useState } from 'react';
import { useApi, useCan, useDebounced } from '../../hooks/useApi';
import { api } from '../../services/apiClient';
import { saved } from '../../hooks/useAction';
import { Panel, Notice } from '../../components/common/UI';
import { FormDialog } from '../../components/forms/FormDialog';
import type { Page, Project } from '../../types';
export default function SourceIntake({ projectId }: { projectId?: string }) {
  const can = useCan('rfq.intake');
  const status = useApi<{ outlook: boolean; drive: boolean; note: string }>('/intake/status', can);
  const [kind, setKind] = useState<'outlook' | 'drive' | null>(null);
  const sources = useApi<{ id: string; name: string }[]>('/intake/' + kind, !!kind);
  const [search, setSearch] = useState('');
  const projects = useApi<Page<Project>>(
    '/projects?search=' + encodeURIComponent(useDebounced(search)),
    can && !projectId && !!kind,
  );
  if (!can) return null;
  return (
    <Panel
      title="Import from connected sources"
      subtitle="Register enquiries and source documents from your approved Microsoft 365 folders."
      action={
        <div className="row-actions">
          <button
            className="text-button"
            disabled={!status.data?.outlook}
            onClick={() => setKind('outlook')}
          >
            Outlook enquiries
          </button>
          <button
            className="text-button"
            disabled={!status.data?.drive}
            onClick={() => setKind('drive')}
          >
            SharePoint / OneDrive
          </button>
        </div>
      }
    >
      {!status.data?.outlook && !status.data?.drive && (
        <Notice>
          Configure Microsoft 365 credentials and the approved source folders to enable import.
          Local RFQ registration and document uploads remain available.
        </Notice>
      )}
      {kind && (
        <FormDialog
          title={kind === 'outlook' ? 'Import Outlook enquiry' : 'Import drive source'}
          description={
            sources.error
              ? 'The source could not be listed. Check tenant permissions and configured folders.'
              : kind === 'outlook'
                ? 'Imports the original email and up to ten attachments into a project, with signature validation, scanning and duplicate protection.'
                : 'Imports a file directly from the configured folder. Register subsequent changes with a different revision and compare them in Documents.'
          }
          fields={[
            ...(!projectId
              ? [
                  { name: 'projectSearch', label: 'Find project', wide: true },
                  {
                    name: 'projectId',
                    label: 'Destination project',
                    type: 'select' as const,
                    required: true,
                    wide: true,
                    options:
                      projects.data?.items.map((p) => ({ value: p.id, label: p.name })) || [],
                  },
                ]
              : []),
            {
              name: 'sourceId',
              label: kind === 'outlook' ? 'Enquiry' : 'Source file',
              type: 'select',
              required: true,
              wide: true,
              options: sources.data?.map((s) => ({ value: s.id, label: s.name })) || [],
            },
            ...(kind === 'drive'
              ? [
                  { name: 'revision', label: 'Revision', required: true },
                  { name: 'drawingNumber', label: 'Drawing number' },
                ]
              : []),
          ]}
          initial={{ revision: 'A', drawingNumber: '' }}
          onFieldChange={(name, value) => {
            if (name === 'projectSearch') setSearch(value);
            return undefined;
          }}
          onClose={() => setKind(null)}
          submitLabel="Import source"
          submitPendingLabel="Importing source…"
          onSubmit={async (v) => {
            const { data } = await api.post<{ alreadyImported: boolean }>('/intake/' + kind, {
              ...v,
              projectId: projectId || v.projectId,
            });
            await saved(
              data.alreadyImported
                ? 'This source was already imported.'
                : 'Source imported. Review extracted facts and register any clarification questions.',
            );
          }}
        />
      )}
    </Panel>
  );
}
