import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import { Card, Select, Input, Button, Table, Spinner, Badge } from '../components/ui';
import { useReferenceData } from '../hooks/useReferenceData';
import api from '../api/client';

const ROLE_TONE = { ADMIN: 'red', BASE_COMMANDER: 'blue', LOGISTICS_OFFICER: 'amber' };

export default function Users() {
  const { bases } = useReferenceData();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'LOGISTICS_OFFICER', baseId: '' });
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  function loadUsers() {
    setLoading(true);
    api
      .get('/users')
      .then((res) => setUsers(res.data))
      .finally(() => setLoading(false));
  }

  useEffect(loadUsers, []);

  async function handleSubmit(e) {
    e.preventDefault();
    const errors = {};
    if (!form.name) errors.name = 'Required';
    if (!form.email) errors.email = 'Required';
    if (!form.password || form.password.length < 8) errors.password = 'Minimum 8 characters';
    if (form.role === 'BASE_COMMANDER' && !form.baseId) errors.baseId = 'Base commanders must have a base';
    setFormErrors(errors);
    if (Object.keys(errors).length) return;

    setSubmitting(true);
    try {
      await api.post('/users', {
        name: form.name,
        email: form.email,
        password: form.password,
        role: form.role,
        baseId: form.baseId ? Number(form.baseId) : null,
      });
      toast.success('User created');
      setForm({ name: '', email: '', password: '', role: 'LOGISTICS_OFFICER', baseId: '' });
      loadUsers();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create user');
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(u) {
    try {
      await api.patch(`/users/${u.id}`, { isActive: !u.is_active });
      toast.success(u.is_active ? 'User deactivated' : 'User activated');
      loadUsers();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update user');
    }
  }

  return (
    <Layout title="User Management">
      <Card title="Create a User">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-4 items-start">
          <Input label="Name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} error={formErrors.name} />
          <Input label="Email" type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} error={formErrors.email} />
          <Input label="Temporary password" type="password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} error={formErrors.password} />
          <Select label="Role" value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value, baseId: e.target.value === 'BASE_COMMANDER' ? f.baseId : '' }))}>
            <option value="ADMIN">Admin</option>
            <option value="BASE_COMMANDER">Base Commander</option>
            <option value="LOGISTICS_OFFICER">Logistics Officer</option>
          </Select>
          <Select
            label="Base"
            value={form.baseId}
            onChange={(e) => setForm((f) => ({ ...f, baseId: e.target.value }))}
            error={formErrors.baseId}
            disabled={form.role !== 'BASE_COMMANDER'}
          >
            <option value="">{form.role === 'BASE_COMMANDER' ? 'Select base' : 'N/A'}</option>
            {bases.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
          <div className="pt-6">
            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Creating…' : 'Create User'}
            </Button>
          </div>
        </form>
      </Card>

      <div className="h-6" />

      <Card title="All Users">
        {loading ? (
          <Spinner />
        ) : (
          <Table
            columns={[
              { key: 'name', header: 'Name' },
              { key: 'email', header: 'Email' },
              { key: 'role', header: 'Role', render: (r) => <Badge tone={ROLE_TONE[r.role]}>{r.role.replace('_', ' ')}</Badge> },
              { key: 'base_name', header: 'Base', render: (r) => r.base_name || '—' },
              { key: 'is_active', header: 'Status', render: (r) => <Badge tone={r.is_active ? 'green' : 'slate'}>{r.is_active ? 'Active' : 'Inactive'}</Badge> },
              {
                key: 'actions',
                header: 'Actions',
                render: (r) => (
                  <button className="text-xs font-semibold text-[var(--color-brand)] hover:underline" onClick={() => toggleActive(r)}>
                    {r.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                ),
              },
            ]}
            rows={users}
          />
        )}
      </Card>
    </Layout>
  );
}
