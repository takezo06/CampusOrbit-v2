import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAccount } from '@/hooks/useAccount';
import { api } from '@/lib/api';
import { OLD_AFTER_MS } from '@/lib/time';

/** "I see it too" for signed-in students. Old sightings and the student's own reports cannot be confirmed. */
export default function ConfirmButton({ sighting, now }) {
  const { account } = useAccount();
  const client = useQueryClient();
  const confirm = useMutation({
    mutationFn: () => api(`/sightings/${encodeURIComponent(sighting.id)}/confirm`, { method: 'POST' }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['transit'] }),
  });

  if (!account) return null;
  if (now - sighting.seenAt >= OLD_AFTER_MS) return null;
  if (account.recent.some((report) => report.id === sighting.id)) return null;

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => confirm.mutate()}
        disabled={confirm.isPending || confirm.isSuccess}
        className="orbit-btn-green self-start disabled:opacity-60"
      >
        {confirm.isSuccess ? 'Confirmed' : 'I see it too'}
      </button>
      {confirm.isError && <p role="alert" className="break-words text-[#840000]">{confirm.error.message}</p>}
    </div>
  );
}
