import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import { Card, Select, Input, Button, Table, Spinner } from '../components/ui';
import { useReferenceData } from '../hooks/useReferenceData';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';

export default function Purchases() {
  const { user } = useAuth();
  const { bases, equipmentTypes } = useReferenceData();
  const [form, setForm] = useState({ baseId: '', equipmentTypeId: '', quantity: '', purchaseDate: '' });
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [filters, setFilters] = useState({ equipmentTypeId: '', startDate: '', endDate: '' });
  const [data, setData] = useState({ data: [], total: 0 });
  const [loading, setLoading] = useState(true);

  const visibleBases = user.role === 'BASE_COMMANDER' ? bases.filter((b) => b.id === user.baseId) : bases;

  function loadPurchases() {
    setLoading(true);
    const params = {};
    if (filters.equipmentTypeId) params.equipmentTypeId = filters.equipmentTypeId;
    if (filters.startDate) params.startDate = filters.startDate;
    if (filters.endDate) params.endDate = filters.endDate;
    api
      .get('/purchases', { params })
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }

  useEffect(loadPurchases, [filters]);

  async function handleSubmit(e) {
    e.preventDefault();
    const errors = {};
    if (!form.baseId) errors.baseId = 'Required';
    if (!form.equipmentTypeId) errors.equipmentTypeId = 'Required';
    if (!form.quantity || Number(form.quantity) <= 0) errors.quantity = 'Must be a positive number';
    if (!form.purchaseDate) errors.purchaseDate = 'Required';
    setFormErrors(errors);
    if (Object.keys(errors).length) return;

    setSubmitting(true);
    try {
      await api.post('/purchases', {
        baseId: Number(form.baseId),
        equipmentTypeId: Number(form.equipmentTypeId),
        quantity: Number(form.quantity),
        purchaseDate: form.purchaseDate,
      });
      toast.success('Purchase recorded');
      setForm({ baseId: '', equipmentTypeId: '', quantity: '', purchaseDate: '' });
      loadPurchases();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to record purchase');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Layout title="Purchases">
      <Card title="Record a Purchase">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-5 gap-4 items-start">
          <Select label="Base" value={form.baseId} onChange={(e) => setForm((f) => ({ ...f, baseId: e.target.value }))} error={formErrors.baseId}>
            <option value="">Select base</option>
            {visibleBases.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
          <Select
            label="Equipment"
            value={form.equipmentTypeId}
            onChange={(e) => setForm((f) => ({ ...f, equipmentTypeId: e.target.value }))}
            error={formErrors.equipmentTypeId}
          >
            <option value="">Select equipment</option>
            {equipmentTypes.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </Select>
          <Input
            label="Quantity"
            type="number"
            min="1"
            value={form.quantity}
            onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))}
            error={formErrors.quantity}
          />
          <Input
            label="Purchase date"
            type="date"
            value={form.purchaseDate}
            onChange={(e) => setForm((f) => ({ ...f, purchaseDate: e.target.value }))}
            error={formErrors.purchaseDate}
          />
          <div className="pt-6">
            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Saving…' : 'Add Purchase'}
            </Button>
          </div>
        </form>
      </Card>

      <div className="h-6" />

      <Card
        title="Purchase History"
        right={
          <div className="flex gap-2">
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))}
              className="border border-slate-300 rounded-md px-2 py-1 text-sm"
            />
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value }))}
              className="border border-slate-300 rounded-md px-2 py-1 text-sm"
            />
            <select
              value={filters.equipmentTypeId}
              onChange={(e) => setFilters((f) => ({ ...f, equipmentTypeId: e.target.value }))}
              className="border border-slate-300 rounded-md px-2 py-1 text-sm"
            >
              <option value="">All equipment</option>
              {equipmentTypes.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
          </div>
        }
      >
        {loading ? (
          <Spinner />
        ) : (
          <Table
            columns={[
              { key: 'purchase_date', header: 'Date', render: (r) => new Date(r.purchase_date).toLocaleDateString() },
              { key: 'base_name', header: 'Base' },
              { key: 'equipment_name', header: 'Equipment' },
              { key: 'quantity', header: 'Quantity' },
              { key: 'created_by_name', header: 'Recorded By' },
            ]}
            rows={data.data}
            emptyMessage="No purchases recorded yet."
          />
        )}
      </Card>
    </Layout>
  );
}
