import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '../services/apiClient';
import { useSession } from '../store/session';
export function useApi<T>(path: string, enabled = true, poll = false) {
  return useQuery({
    queryKey: [path],
    queryFn: async () => (await api.get<T>(path)).data,
    enabled,
    refetchInterval: poll ? 5000 : false,
  });
}
export function useCan(permission: string) {
  return useSession((s) => s.user?.permissions.includes(permission) ?? false);
}
export function useDebounced(value: string, delay = 250) {
  const [debounced, set] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => set(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
