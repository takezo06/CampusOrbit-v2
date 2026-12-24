import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { plural } from '@/lib/text';
import ErrorMessage from '@/ui/ErrorMessage';
import Field from '@/ui/Field';
import AdminList, { AdminRow } from './AdminList';
import { useAdminChange } from './useAdminChange';

export default function AdminUsers() {
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const [confirmingId, setConfirmingId] = useState(null);

  // Wait for typing to stop so every keystroke does not send a request.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(typed.trim()), 300);
    return () => clearTimeout(timer);
  }, [typed]);

  const query = useQuery({
    queryKey: queryKeys.admin('users', search),
    queryFn: () => api(`/admin/users?search=${encodeURIComponent(search)}`),
  });
  const change = useAdminChange('users');
  const setSuspended = (user, suspended) =>
    change.mutate({ id: user.id, body: { suspended } }, { onSuccess: () => setConfirmingId(null) });

  function actionsFor(user) {
    if (user.isAdmin) return null;
    if (user.suspended) {
      return (
        <button type="button" disabled={change.isPending} onClick={() => setSuspended(user, false)} className="orbit-btn-outline">
          Unsuspend
        </button>
      );
    }
    if (confirmingId !== user.id) {
      return <button type="button" onClick={() => setConfirmingId(user.id)} className="orbit-btn-outline">Suspend</button>;
    }
    return (
      <div className="flex flex-col gap-2">
        <p>Suspend {user.name}? They will be signed out everywhere.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={change.isPending} onClick={() => setSuspended(user, true)} className="orbit-btn-maroon">
            Yes, suspend
          </button>
          <button type="button" onClick={() => setConfirmingId(null)} className="orbit-btn-outline">Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-2xl font-bold">Users</h2>

      <div className="max-w-xl">
        <Field label="Search by name or email" type="search" value={typed} onChange={(event) => setTyped(event.target.value)} />
      </div>
      <ErrorMessage error={change.error} />

      <AdminList query={query} items={query.data?.users} loadingText="Loading users..." emptyText="No users match that search.">
        {(user) => (
          <AdminRow key={user.id} actions={actionsFor(user)}>
            <p className="break-words text-lg font-bold">{user.name}</p>
            <p className="break-all text-muted">{user.email}</p>
            <p className="text-muted">
              {plural(user.reportCount, 'report')}
              {user.isAdmin && ' · Admin'}
              {user.suspended && ' · Suspended'}
            </p>
          </AdminRow>
        )}
      </AdminList>
    </div>
  );
}
