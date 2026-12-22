import { api } from './apiClient';

export const MAX_UPLOAD_BYTES = 512 * 1024 * 1024;

export function uploadDocument(
  projectId: string,
  data: FormData,
  progress?: (percent: number) => void,
) {
  return api.post(`/projects/${projectId}/documents`, data, {
    timeout: 30 * 60_000,
    onUploadProgress: ({ loaded, total }) => {
      if (total) progress?.(Math.min(100, Math.round((loaded / total) * 100)));
    },
  });
}
