import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAccount } from '@/account/useAccount';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import ErrorMessage from '@/ui/ErrorMessage';

/** "I see it too" for signed-in students. They cannot confirm their own reports. */
export default function ConfirmButton({ sightingId }) {
  const { account } = useAccount();
  const client = useQueryClient();
  const confirm = useMutation({
    mutationFn: () => api(`/sightings/${encodeURIComponent(sightingId)}/confirm`, { method: 'POST' }),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.transit }),
  });

  if (!account) return null;
  if (account.recent.some((report) => report.id === sightingId)) return null;

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => confirm.mutate()}
        disabled={confirm.isPending || confirm.isSuccess}
        className="orbit-btn-green self-start"
      >
        {confirm.isSuccess ? 'Confirmed' : 'I see it too'}
      </button>
      <ErrorMessage error={confirm.error} />
    </div>
  );
}
