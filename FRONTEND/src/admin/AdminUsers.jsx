import { useEffect, useId, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { plural } from '@/lib/text';
import Dialog from '@/ui/Dialog';
import ErrorMessage from '@/ui/ErrorMessage';
import Field from '@/ui/Field';
import Section from '@/ui/Section';
import AdminList, { AdminRow } from './AdminList';
import Announcement from './Announcement';
import { useAdminChange } from './useAdminChange';

export default function AdminUsers() {
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  // The user stays after closing, so their name does not vanish while the dialog goes away.
  const [confirmation, setConfirmation] = useState({ user: null, open: false });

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
  const found = search && query.data ? `${plural(query.data.users.length, 'user')} found for “${search}”.` : '';

  const close = () => {
    setConfirmation((current) => ({ ...current, open: false }));
    // Resetting during a request would lose its result.
    if (!change.isPending) change.reset();
  };

  const ask = (user) => {
    if (!change.isPending) change.reset();
    setConfirmation({ user, open: true });
  };

  const setSuspended = (user, suspended) => {
    setNotice('');
    change.mutate({ id: user.id, body: { suspended } }, {
      onSuccess: () => {
        setConfirmation((current) => (current.user?.id === user.id ? { ...current, open: false } : current));
        setNotice(`${user.name} ${suspended ? 'suspended' : 'unsuspended'}.`);
      },
    });
  };

  return (
    <Section title="Users">
      <div className="max-w-xl">
        <Field
          label="Search by name or email"
          type="search"
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
            setNotice('');
          }}
        />
      </div>
      {!confirmation.open && <ErrorMessage error={change.error} />}
      <Announcement message={notice || found} />

      <AdminList query={query} items={query.data?.users} loadingText="Loading users…" emptyText="No users match that search.">
        {(user) => (
          <UserRow
            key={user.id}
            user={user}
            busy={change.isPending}
            onSuspend={() => ask(user)}
            onUnsuspend={() => setSuspended(user, false)}
          />
        )}
      </AdminList>

      <Dialog
        open={confirmation.open}
        title={`Suspend ${confirmation.user?.name ?? 'this user'}?`}
        onClose={close}
        actions={
          <>
            <button type="button" onClick={close} className="orbit-btn orbit-btn-secondary">Cancel</button>
            <button
              type="button"
              aria-disabled={change.isPending}
              onClick={() => setSuspended(confirmation.user, true)}
              className="orbit-btn orbit-btn-primary"
            >
              Yes, suspend
            </button>
          </>
        }
      >
        <p>They will be signed out everywhere.</p>
        {confirmation.open && <ErrorMessage error={change.error} />}
      </Dialog>
    </Section>
  );
}

function UserRow({ user, busy, onSuspend, onUnsuspend }) {
  const nameId = useId();
  const emailId = useId();
  return (
    <AdminRow
      actions={
        !user.isAdmin && (
          // One button for both states, so focus stays on it when the state changes.
          <button
            type="button"
            aria-disabled={user.suspended && busy}
            aria-describedby={`${nameId} ${emailId}`}
            onClick={user.suspended ? onUnsuspend : onSuspend}
            className="orbit-btn orbit-btn-secondary aria-disabled:text-muted"
          >
            {user.suspended ? 'Unsuspend' : 'Suspend'}
          </button>
        )
      }
    >
      <h3 id={nameId} className="orbit-h3">{user.name}</h3>
      <p id={emailId} className="break-all text-muted">{user.email}</p>
      <p className="flex flex-wrap items-center gap-2">
        <span className="tabular-nums text-muted">{plural(user.reportCount, 'report')}</span>
        {user.isAdmin && <span className="orbit-badge">Admin</span>}
        {user.suspended && <span className="orbit-badge">Suspended</span>}
      </p>
    </AdminRow>
  );
}
