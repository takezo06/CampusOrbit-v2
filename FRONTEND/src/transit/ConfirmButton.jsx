import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAccount } from '@/account/useAccount';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import ErrorMessage from '@/ui/ErrorMessage';

/** "I see it too" for signed-in students. They cannot confirm their own reports. */
export default function ConfirmButton({ sightingId, describedBy }) {
  const { account } = useAccount();
  const client = useQueryClient();
  const confirm = useMutation({
    mutationFn: () => api(`/sightings/${encodeURIComponent(sightingId)}/confirm`, { method: 'POST' }),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.transit }),
  });

  if (!account) return null;
  if (account.recent.some((report) => report.id === sightingId)) return null;

  const isDone = confirm.isPending || confirm.isSuccess;

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => !isDone && confirm.mutate()}
        // Not disabled, because that would drop keyboard focus.
        aria-disabled={isDone}
        // Every card has a button with the same name, so say which vehicle this one is for.
        aria-describedby={describedBy}
        className="orbit-btn orbit-btn-secondary sm:self-start"
      >
        {confirm.isSuccess ? 'Confirmed' : 'I see it too'}
      </button>
      <p role="status" className="sr-only">{confirm.isSuccess && 'Sighting confirmed.'}</p>
      <ErrorMessage error={confirm.error} />
    </div>
  );
}
