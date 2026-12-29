import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PiCheckBold } from 'react-icons/pi';
import { queryKeys } from '@/lib/queryKeys';
import { confirmSighting } from '@/rewards/awards';
import Points from '@/rewards/Points';
import { useRewards } from '@/rewards/useRewards';
import ErrorMessage from '@/ui/ErrorMessage';
import { buzz } from '@/ui/haptics';

/** "I see it too" for signed-in students. They cannot confirm their own reports. */
export default function ConfirmButton({ sightingId, describedBy }) {
  const rewards = useRewards();
  const client = useQueryClient();

  // In this order, so that the sighting's own count is up to date before the award stops standing in for it.
  async function refresh() {
    await client.invalidateQueries({ queryKey: queryKeys.transit });
    await client.invalidateQueries({ queryKey: queryKeys.account });
  }

  const confirm = useMutation({
    mutationFn: (points) => confirmSighting({ userId: rewards.account.user.id, sightingId, points }),
    // Without signal it fails at once. The default would wait for signal and say nothing.
    networkMode: 'always',
    onSuccess: () => {
      refresh(); // Not returned, because "Confirmed" must not wait for it
    },
  });

  if (!rewards) return null;
  const { account, awards, nextConfirm } = rewards;
  const award = awards.find(({ id }) => id === sightingId);
  if (award?.kind === 'report' || account.recent?.some((report) => report.id === sightingId)) return null;

  const isShownNow = confirm.isPending || confirm.isSuccess;
  const isDone = isShownNow || Boolean(award) || Boolean(account.confirmed?.includes(sightingId));
  // What was promised at the tap, then what the server paid.
  const earned = isShownNow ? confirm.data?.points ?? confirm.variables : 0;

  function onClick() {
    if (isDone) return;
    buzz('tap');
    confirm.mutate(nextConfirm);
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative flex items-center gap-3">
        <button
          type="button"
          onClick={onClick}
          // Not disabled, because that would drop keyboard focus.
          aria-disabled={isDone}
          // Every card has a button with the same name, so say which vehicle this one is for.
          aria-describedby={describedBy}
          className="orbit-btn orbit-btn-secondary w-full sm:w-auto"
        >
          {isDone && <PiCheckBold aria-hidden="true" className="h-5 w-5 shrink-0" />}
          {isDone ? 'Confirmed' : 'I see it too'}
        </button>
        {/* On phones it lies on the wide button, so the button does not change size under the finger. */}
        {earned > 0 && <Points earned={earned} className="pointer-events-none absolute right-4 sm:static" />}
      </div>
      <p role="status" className="sr-only">
        {confirm.isSuccess && `Sighting confirmed.${earned > 0 ? ` You earned ${earned} points.` : ''}`}
      </p>
      <ErrorMessage error={confirm.error} />
    </div>
  );
}
