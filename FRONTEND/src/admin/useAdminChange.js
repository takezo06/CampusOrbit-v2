import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';

/**
 * A change to one admin list, such as 'vehicles'. mutate({ id, body }) edits an entry, or adds one
 * when there is no id. Afterwards the admin lists and the public data are downloaded again.
 */
export function useAdminChange(list) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) =>
      id === undefined
        ? api(`/admin/${list}`, { method: 'POST', body })
        : api(`/admin/${list}/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.admin() }),
        client.invalidateQueries({ queryKey: queryKeys.transit }),
      ]),
  });
}
