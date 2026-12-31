import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';

/**
 * A change to one admin list, such as 'vehicles'. mutate({ id, body }) edits an entry, or adds one
 * when there is no id. mutate({ id, remove: true }) deletes an entry. Afterwards the admin lists and the public data are downloaded again.
 * mutate does nothing while a change is already being sent.
 */
export function useAdminChange(list) {
  const client = useQueryClient();
  // Buttons stay focusable while sending (a disabled one drops focus), so double clicks stop here.
  const sending = useRef(false);
  const change = useMutation({
    // Fails at once without signal. Otherwise it would wait, and be sent later even if it was cancelled by then.
    networkMode: 'always',
    mutationFn: ({ id, body, remove = false }) =>
      id === undefined
        ? api(`/admin/${list}`, { method: 'POST', body })
        : api(`/admin/${list}/${encodeURIComponent(id)}`, { method: remove ? 'DELETE' : 'PATCH', body }),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.admin() }),
        client.invalidateQueries({ queryKey: queryKeys.transit }),
      ]),
    onSettled: () => {
      sending.current = false;
    },
  });

  return {
    ...change,
    mutate: (variables, options) => {
      if (sending.current) return;
      sending.current = true;
      change.mutate(variables, options);
    },
  };
}
