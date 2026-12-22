import { useMutation } from '@tanstack/react-query';
import { errorMessage, queryClient } from '../services/apiClient';
import { useUi } from '../store/session';
export function useAction() {
  return useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    onSuccess: () => {
      void queryClient.invalidateQueries();
    },
    onError: (error) => useUi.getState().notify(errorMessage(error)),
  });
}
export async function saved(message = 'Changes saved.') {
  await queryClient.invalidateQueries();
  useUi.getState().notify(message);
}
