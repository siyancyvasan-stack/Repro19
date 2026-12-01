import React from 'react';
import { createPortal } from 'react-dom';
import { Edit3, Loader2, Save, Users, X } from 'lucide-react';
import { FactoryLayout } from '../components/layout/FactoryLayout';
import { apiRequest } from '../services/apiClient';

type SalesPerson = {
  id: string;
  name: string;
  email: string;
  employeeCode: string;
  phone?: string;
  region?: string;
  avatarUrl?: string;
  status: string;
};

const fieldLabels: Record<string, string> = {
  name: 'Full Name',
  email: 'Email Address',
  employeeCode: 'Employee Code / ID',
  phone: 'Phone Number',
  avatarUrl: 'Avatar Image URL',
};

export const SalesPersonsPage = () => {
  const [users, setUsers] = React.useState<SalesPerson[]>([]);
  const [editing, setEditing] = React.useState<SalesPerson | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(
    () =>
      apiRequest<{ users: SalesPerson[] }>('/api/v1/admin/users?role=AGENT')
        .then((data) => setUsers(data.users))
        .finally(() => setLoading(false)),
    [],
  );

  React.useEffect(() => {
    void load();
  }, [load]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const result = await apiRequest<{ user: SalesPerson }>(
        `/api/v1/admin/users/${editing.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            name: editing.name,
            email: editing.email,
            employeeCode: editing.employeeCode,
            phone: editing.phone || '',
            avatarUrl: editing.avatarUrl || '',
          }),
        },
      );
      setUsers((items) =>
        items.map((item) => (item.id === result.user.id ? result.user : item)),
      );
      setEditing(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <FactoryLayout>
      <div className="space-y-5">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-950">
            <Users className="text-indigo-600" />
            Sales Person Profiles
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            View and maintain complete sales-person account details.
          </p>
        </div>

        {loading ? (
          <div className="grid min-h-48 place-items-center">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="divide-y divide-slate-100">
              {users.map((user) => (
                <div
                  key={user.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-slate-50/60 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.name}
                        className="h-12 w-12 rounded-xl object-cover"
                      />
                    ) : (
                      <div className="grid h-12 w-12 place-items-center rounded-xl bg-indigo-100 font-bold text-indigo-700">
                        {user.name[0]}
                      </div>
                    )}
                    <div>
                      <p className="font-extrabold text-slate-900">{user.name}</p>
                      <p className="text-sm text-slate-500">
                        {user.email} · ID {user.employeeCode}
                      </p>
                      <p className="text-xs text-slate-400">
                        {user.phone || 'No phone'} · {user.region || 'No region'} ·{' '}
                        {user.status}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditing({ ...user })}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-bold text-white shadow-sm shadow-indigo-100 transition-all hover:bg-indigo-700 hover:shadow-indigo-200 active:scale-95"
                  >
                    <Edit3 className="h-4 w-4" />
                    Maintain
                  </button>
                </div>
              ))}
            </div>
            {!users.length && (
              <p className="p-8 text-center text-sm text-slate-500">
                No sales persons found.
              </p>
            )}
          </div>
        )}

        {/* Modal rendered via Portal directly into document.body for true screen centering and solid white background */}
        {editing &&
          createPortal(
            <div
              className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
              onClick={() => setEditing(null)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative my-auto w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 !bg-white bg-white text-slate-900 shadow-2xl"
              >
                <form onSubmit={save} className="space-y-4 p-6 sm:p-7">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                        <Users className="h-5 w-5" />
                      </div>
                      <div>
                        <h2 className="text-lg font-black text-slate-950">
                          Maintain Sales Person Profile
                        </h2>
                        <p className="text-xs text-slate-500">
                          Update account credentials and details
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditing(null)}
                      aria-label="Close dialog"
                      className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-3.5">
                    {(
                      [
                        'name',
                        'email',
                        'employeeCode',
                        'phone',
                        'avatarUrl',
                      ] as const
                    ).map((key) => (
                      <label
                        key={key}
                        className="block text-xs font-bold text-slate-700"
                      >
                        <span>{fieldLabels[key] || key}</span>
                        <input
                          required={key !== 'phone' && key !== 'avatarUrl'}
                          type={key === 'email' ? 'email' : 'text'}
                          value={editing[key] || ''}
                          placeholder={`Enter ${fieldLabels[key] || key}`}
                          onChange={(e) =>
                            setEditing({ ...editing, [key]: e.target.value })
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 !bg-white bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 shadow-sm transition-all focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                      </label>
                    ))}
                  </div>

                  <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setEditing(null)}
                      className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-bold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {saving ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4" />
                      )}
                      {saving ? 'Saving…' : 'Save details'}
                    </button>
                  </div>
                </form>
              </div>
            </div>,
            document.body,
          )}
      </div>
    </FactoryLayout>
  );
};
