import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import { Card, Select, Input, Button, Table, Spinner, Badge, ConfirmDialog } from '../components/ui';
import { useReferenceData } from '../hooks/useReferenceData';
import api from '../api/client';

const STATUS_TONE = { PENDING: 'amber', COMPLETED: 'green', CANCELLED: 'red' };

export default function Transfers() {
  const { bases, equipmentTypes } = useReferenceData();
  const [form, setForm] = useState({ sourceBaseId: '', destinationBaseId: '', equipmentTypeId: '', quantity: '', transferDate: '' });
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [statusFilter, setStatusFilter] = useState('');
  const [data, setData] = useState({ data: [] });
  const [loading, setLoading] = useState(true);
  const [confirmAction, setConfirmAction] = useState(null); // { id, type: 'confirm'|'cancel' }

  function loadTransfers() {
    setLoading(true);
    const params = {};
    if (statusFilter) params.status = statusFilter;
    api
      .get('/transfers', { params })
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }

  useEffect(loadTransfers, [statusFilter]);

  async function handleSubmit(e) {
    e.preventDefault();
    const errors = {};
    if (!form.sourceBaseId) errors.sourceBaseId = 'Required';
    if (!form.destinationBaseId) errors.destinationBaseId = 'Required';
    if (form.sourceBaseId && form.sourceBaseId === form.destinationBaseId) {
      errors.destinationBaseId = 'Must differ from source base';
    }
    if (!form.equipmentTypeId) errors.equipmentTypeId = 'Required';
    if (!form.quantity || Number(form.quantity) <= 0) errors.quantity = 'Must be a positive number';
    if (!form.transferDate) errors.transferDate = 'Required';
    setFormErrors(errors);
    if (Object.keys(errors).length) return;

    setSubmitting(true);
    try {
      await api.post('/transfers', {
        sourceBaseId: Number(form.sourceBaseId),
        destinationBaseId: Number(form.destinationBaseId),
        equipmentTypeId: Number(form.equipmentTypeId),
        quantity: Number(form.quantity),
        transferDate: form.transferDate,
      });
      toast.success('Transfer initiated');
      setForm({ sourceBaseId: '', destinationBaseId: '', equipmentTypeId: '', quantity: '', transferDate: '' });
      loadTransfers();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to initiate transfer');
    } finally {
      setSubmitting(false);
    }
  }

  async function runAction() {
    if (!confirmAction) return;
    try {
      await api.post(`/transfers/${confirmAction.id}/${confirmAction.type}`);
      toast.success(confirmAction.type === 'confirm' ? 'Transfer confirmed' : 'Transfer cancelled');
      loadTransfers();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Action failed');
    } finally {
      setConfirmAction(null);
    }
  }

  return (
    <Layout title="Transfers">
      <Card title="Initiate a Transfer">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-4 items-start">
          <Select label="Source base" value={form.sourceBaseId} onChange={(e) => setForm((f) => ({ ...f, sourceBaseId: e.target.value }))} error={formErrors.sourceBaseId}>
            <option value="">Select</option>
            {bases.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
          <Select label="Destination base" value={form.destinationBaseId} onChange={(e) => setForm((f) => ({ ...f, destinationBaseId: e.target.value }))} error={formErrors.destinationBaseId}>
            <option value="">Select</option>
            {bases.map((b) => (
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
          <Input label="Quantity" type="number" min="1" value={form.quantity} onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))} error={formErrors.quantity} />
          <Input label="Transfer date" type="date" value={form.transferDate} onChange={(e) => setForm((f) => ({ ...f, transferDate: e.target.value }))} error={formErrors.transferDate} />
          <div className="pt-6">
            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Saving…' : 'Initiate'}
            </Button>
          </div>
        </form>
      </Card>

      <div className="h-6" />

      <Card
        title="Transfer History"
        right={
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border border-slate-300 rounded-md px-2 py-1 text-sm">
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        }
      >
        {loading ? (
          <Spinner />
        ) : (
          <Table
            columns={[
              { key: 'transfer_date', header: 'Date', render: (r) => new Date(r.transfer_date).toLocaleDateString() },
              { key: 'source_base_name', header: 'From' },
              { key: 'destination_base_name', header: 'To' },
              { key: 'equipment_name', header: 'Equipment' },
              { key: 'quantity', header: 'Qty' },
              { key: 'status', header: 'Status', render: (r) => <Badge tone={STATUS_TONE[r.status]}>{r.status}</Badge> },
              {
                key: 'actions',
                header: 'Actions',
                render: (r) =>
                  r.status === 'PENDING' ? (
                    <div className="flex gap-2">
                      <button className="text-xs font-semibold text-green-700 hover:underline" onClick={() => setConfirmAction({ id: r.id, type: 'confirm' })}>
                        Confirm
                      </button>
                      <button className="text-xs font-semibold text-red-700 hover:underline" onClick={() => setConfirmAction({ id: r.id, type: 'cancel' })}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  ),
              },
            ]}
            rows={data.data}
            emptyMessage="No transfers recorded yet."
          />
        )}
      </Card>

      <ConfirmDialog
        open={!!confirmAction}
        title={confirmAction?.type === 'confirm' ? 'Confirm Transfer Receipt' : 'Cancel Transfer'}
        message={
          confirmAction?.type === 'confirm'
            ? 'This will mark the transfer as completed and update stock at both bases. Continue?'
            : 'This will cancel the pending transfer. Continue?'
        }
        confirmLabel={confirmAction?.type === 'confirm' ? 'Confirm Receipt' : 'Cancel Transfer'}
        onConfirm={runAction}
        onCancel={() => setConfirmAction(null)}
      />
    </Layout>
  );
}
