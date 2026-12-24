import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import { Card, Select, Input, Button, Table, Spinner } from '../components/ui';
import { useReferenceData } from '../hooks/useReferenceData';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';

export default function Expenditures() {
  const { user } = useAuth();
  const { bases, equipmentTypes } = useReferenceData();
  const [form, setForm] = useState({
    baseId: user.role === 'BASE_COMMANDER' ? String(user.baseId) : '',
    equipmentTypeId: '',
    quantity: '',
    expenditureDate: '',
    reason: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [data, setData] = useState({ data: [] });
  const [loading, setLoading] = useState(true);

  const visibleBases = user.role === 'BASE_COMMANDER' ? bases.filter((b) => b.id === user.baseId) : bases;

  function loadExpenditures() {
    setLoading(true);
    api
      .get('/expenditures')
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }

  useEffect(loadExpenditures, []);

  async function handleSubmit(e) {
    e.preventDefault();
    const errors = {};
    if (!form.baseId) errors.baseId = 'Required';
    if (!form.equipmentTypeId) errors.equipmentTypeId = 'Required';
    if (!form.quantity || Number(form.quantity) <= 0) errors.quantity = 'Must be a positive number';
    if (!form.expenditureDate) errors.expenditureDate = 'Required';
    if (!form.reason) errors.reason = 'Required';
    setFormErrors(errors);
    if (Object.keys(errors).length) return;

    setSubmitting(true);
    try {
      await api.post('/expenditures', {
        baseId: Number(form.baseId),
        equipmentTypeId: Number(form.equipmentTypeId),
        quantity: Number(form.quantity),
        expenditureDate: form.expenditureDate,
        reason: form.reason,
      });
      toast.success('Expenditure recorded');
      setForm((f) => ({ ...f, equipmentTypeId: '', quantity: '', expenditureDate: '', reason: '' }));
      loadExpenditures();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to record expenditure');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Layout title="Expenditures">
      <Card title="Record an Expenditure">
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
          <Input label="Quantity" type="number" min="1" value={form.quantity} onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))} error={formErrors.quantity} />
          <Input label="Date" type="date" value={form.expenditureDate} onChange={(e) => setForm((f) => ({ ...f, expenditureDate: e.target.value }))} error={formErrors.expenditureDate} />
          <Input label="Reason" value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} error={formErrors.reason} placeholder="e.g. Training exercise" />
          <div className="pt-6">
            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Saving…' : 'Record'}
            </Button>
          </div>
        </form>
      </Card>

      <div className="h-6" />

      <Card title="Expenditure History">
        {loading ? (
          <Spinner />
        ) : (
          <Table
            columns={[
              { key: 'expenditure_date', header: 'Date', render: (r) => new Date(r.expenditure_date).toLocaleDateString() },
              { key: 'base_name', header: 'Base' },
              { key: 'equipment_name', header: 'Equipment' },
              { key: 'quantity', header: 'Qty' },
              { key: 'reason', header: 'Reason' },
              { key: 'created_by_name', header: 'Recorded By' },
            ]}
            rows={data.data}
            emptyMessage="No expenditures recorded yet."
          />
        )}
      </Card>
    </Layout>
  );
}
