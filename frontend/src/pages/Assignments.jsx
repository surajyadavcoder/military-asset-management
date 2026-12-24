import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import { Card, Select, Input, Button, Table, Spinner, Badge, ConfirmDialog } from '../components/ui';
import { useReferenceData } from '../hooks/useReferenceData';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';

export default function Assignments() {
  const { user } = useAuth();
  const { bases, equipmentTypes } = useReferenceData();
  const [form, setForm] = useState({
    baseId: user.role === 'BASE_COMMANDER' ? String(user.baseId) : '',
    equipmentTypeId: '',
    personnelName: '',
    personnelDetails: '',
    quantity: '',
    assignedDate: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [statusFilter, setStatusFilter] = useState('');
  const [data, setData] = useState({ data: [] });
  const [loading, setLoading] = useState(true);
  const [returningId, setReturningId] = useState(null);
  const [returnDate, setReturnDate] = useState('');

  const visibleBases = user.role === 'BASE_COMMANDER' ? bases.filter((b) => b.id === user.baseId) : bases;

  function loadAssignments() {
    setLoading(true);
    const params = {};
    if (statusFilter) params.status = statusFilter;
    api
      .get('/assignments', { params })
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }

  useEffect(loadAssignments, [statusFilter]);

  async function handleSubmit(e) {
    e.preventDefault();
    const errors = {};
    if (!form.baseId) errors.baseId = 'Required';
    if (!form.equipmentTypeId) errors.equipmentTypeId = 'Required';
    if (!form.personnelName) errors.personnelName = 'Required';
    if (!form.quantity || Number(form.quantity) <= 0) errors.quantity = 'Must be a positive number';
    if (!form.assignedDate) errors.assignedDate = 'Required';
    setFormErrors(errors);
    if (Object.keys(errors).length) return;

    setSubmitting(true);
    try {
      await api.post('/assignments', {
        baseId: Number(form.baseId),
        equipmentTypeId: Number(form.equipmentTypeId),
        personnelName: form.personnelName,
        personnelDetails: form.personnelDetails || undefined,
        quantity: Number(form.quantity),
        assignedDate: form.assignedDate,
      });
      toast.success('Equipment assigned');
      setForm((f) => ({ ...f, equipmentTypeId: '', personnelName: '', personnelDetails: '', quantity: '', assignedDate: '' }));
      loadAssignments();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to assign equipment');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReturn() {
    if (!returnDate) {
      toast.error('Please select a return date');
      return;
    }
    try {
      await api.post(`/assignments/${returningId}/return`, { returnedDate: returnDate });
      toast.success('Equipment returned');
      setReturningId(null);
      setReturnDate('');
      loadAssignments();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to return equipment');
    }
  }

  return (
    <Layout title="Assignments">
      <Card title="Assign Equipment to Personnel">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-4 items-start">
          <Select label="Base" value={form.baseId} onChange={(e) => setForm((f) => ({ ...f, baseId: e.target.value }))} error={formErrors.baseId} disabled={user.role === 'BASE_COMMANDER'}>
            <option value="">Select</option>
            {visibleBases.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
          <Select label="Equipment" value={form.equipmentTypeId} onChange={(e) => setForm((f) => ({ ...f, equipmentTypeId: e.target.value }))} error={formErrors.equipmentTypeId}>
            <option value="">Select</option>
            {equipmentTypes.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </Select>
          <Input label="Personnel name" value={form.personnelName} onChange={(e) => setForm((f) => ({ ...f, personnelName: e.target.value }))} error={formErrors.personnelName} placeholder="Hav. Name" />
          <Input label="Personnel details" value={form.personnelDetails} onChange={(e) => setForm((f) => ({ ...f, personnelDetails: e.target.value }))} placeholder="Unit / role" />
          <Input label="Quantity" type="number" min="1" value={form.quantity} onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))} error={formErrors.quantity} />
          <Input label="Assigned date" type="date" value={form.assignedDate} onChange={(e) => setForm((f) => ({ ...f, assignedDate: e.target.value }))} error={formErrors.assignedDate} />
          <div className="pt-6 lg:col-span-6">
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving…' : 'Assign Equipment'}
            </Button>
          </div>
        </form>
      </Card>

      <div className="h-6" />

      <Card
        title="Assignment History"
        right={
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border border-slate-300 rounded-md px-2 py-1 text-sm">
            <option value="">All statuses</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="RETURNED">Returned</option>
          </select>
        }
      >
        {loading ? (
          <Spinner />
        ) : (
          <Table
            columns={[
              { key: 'assigned_date', header: 'Assigned', render: (r) => new Date(r.assigned_date).toLocaleDateString() },
              { key: 'base_name', header: 'Base' },
              { key: 'equipment_name', header: 'Equipment' },
              { key: 'personnel_name', header: 'Personnel' },
              { key: 'quantity', header: 'Qty' },
              { key: 'status', header: 'Status', render: (r) => <Badge tone={r.status === 'ASSIGNED' ? 'blue' : 'green'}>{r.status}</Badge> },
              {
                key: 'actions',
                header: 'Actions',
                render: (r) =>
                  r.status === 'ASSIGNED' ? (
                    <button className="text-xs font-semibold text-[var(--color-brand)] hover:underline" onClick={() => setReturningId(r.id)}>
                      Return
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">Returned {r.returned_date && new Date(r.returned_date).toLocaleDateString()}</span>
                  ),
              },
            ]}
            rows={data.data}
            emptyMessage="No assignments recorded yet."
          />
        )}
      </Card>

      <ConfirmDialog
        open={!!returningId}
        title="Return Assigned Equipment"
        onCancel={() => setReturningId(null)}
        onConfirm={handleReturn}
        confirmLabel="Return"
        message={
          <div>
            <p className="mb-3">Select the return date to release this equipment back to available stock.</p>
            <input type="date" value={returnDate} onChange={(e) => setReturnDate(e.target.value)} className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
          </div>
        }
      />
    </Layout>
  );
}
