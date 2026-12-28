import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const smallButton = 'min-h-11 rounded-lg border border-[#840000] px-4 font-semibold text-[#840000] hover:bg-[#840000]/5 disabled:opacity-60';

export default function AdminUsers() {
  const client = useQueryClient();
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const [confirmingId, setConfirmingId] = useState(null);

  // Wait for typing to stop so every keystroke does not send a request.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(typed.trim()), 300);
    return () => clearTimeout(timer);
  }, [typed]);

  const list = useQuery({
    queryKey: ['admin', 'users', search],
    queryFn: () => api(search ? `/admin/users?search=${encodeURIComponent(search)}` : '/admin/users'),
  });

  const suspend = useMutation({
    mutationFn: ({ id, suspended }) => api(`/admin/users/${id}`, { method: 'PATCH', body: { suspended } }),
    onSuccess: () => {
      setConfirmingId(null);
      return client.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-2xl font-bold text-[#1e1e1e]">Users</h2>

      <div className="flex max-w-xl flex-col gap-2">
        <label htmlFor="user-search" className="font-semibold text-[#1e1e1e]">Search by name or email</label>
        <input
          id="user-search"
          type="search"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          className="orbit-input"
        />
      </div>

      {suspend.isError && <p role="alert" className="break-words text-[#840000]">{suspend.error.message}</p>}

      {list.isPending && <p className="text-[#5f5c5c]">Loading users...</p>}
      {list.isError && (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-[#840000]">{list.error.message}</p>
          <button type="button" onClick={() => list.refetch()} className={smallButton}>Try again</button>
        </div>
      )}

      {list.data && (
        list.data.users.length === 0 ? (
          <p className="text-[#5f5c5c]">No users match that search.</p>
        ) : (
          <ul className="flex list-none flex-col gap-4 p-0">
            {list.data.users.map((user) => (
              <li key={user.id} className="orbit-card flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0">
                  <p className="break-words text-lg font-bold text-[#1e1e1e]">{user.name}</p>
                  <p className="break-all text-[#5f5c5c]">{user.email}</p>
                  <p className="text-[#5f5c5c]">
                    {user.reportCount} {user.reportCount === 1 ? 'report' : 'reports'}
                    {user.isAdmin && ' · Admin'}
                    {user.suspended && ' · Suspended'}
                  </p>
                </div>

                {user.isAdmin ? null : user.suspended ? (
                  <button
                    type="button"
                    disabled={suspend.isPending}
                    onClick={() => suspend.mutate({ id: user.id, suspended: false })}
                    className={smallButton}
                  >
                    Unsuspend
                  </button>
                ) : confirmingId === user.id ? (
                  <div className="flex flex-col gap-2">
                    <p className="text-[#1e1e1e]">Suspend {user.name}? They will be signed out everywhere.</p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={suspend.isPending}
                        onClick={() => suspend.mutate({ id: user.id, suspended: true })}
                        className="orbit-btn-maroon disabled:opacity-60"
                      >
                        Yes, suspend
                      </button>
                      <button type="button" onClick={() => setConfirmingId(null)} className={smallButton}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => setConfirmingId(user.id)} className={smallButton}>
                    Suspend
                  </button>
                )}
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}
