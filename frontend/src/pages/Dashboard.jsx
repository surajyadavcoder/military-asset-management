import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import { MetricCard, Card, Select, Spinner, Modal } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useReferenceData } from '../hooks/useReferenceData';
import api from '../api/client';

function defaultDateRange() {
  const end = new Date();
  const start = new Date();
  start.setMonth(start.getMonth() - 3);
  const fmt = (d) => d.toISOString().slice(0, 10);
  return { startDate: fmt(start), endDate: fmt(end) };
}

export default function Dashboard() {
  const { user } = useAuth();
  const { bases, equipmentTypes } = useReferenceData();
  const [filters, setFilters] = useState({ ...defaultDateRange(), baseId: '', equipmentTypeId: '' });
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showMovementModal, setShowMovementModal] = useState(false);

  useEffect(() => {
    setLoading(true);
    const params = { startDate: filters.startDate, endDate: filters.endDate };
    if (filters.baseId) params.baseId = filters.baseId;
    if (filters.equipmentTypeId) params.equipmentTypeId = filters.equipmentTypeId;
    api
      .get('/dashboard', { params })
      .then((res) => setSummary(res.data))
      .finally(() => setLoading(false));
  }, [filters]);

  const visibleBases = user.role === 'BASE_COMMANDER' ? bases.filter((b) => b.id === user.baseId) : bases;

  return (
    <Layout title="Dashboard">
      <Card title="Filters">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <label className="block text-sm">
            <span className="block mb-1 font-medium text-slate-700">Start date</span>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))}
              className="w-full border rounded-md px-3 py-2 text-sm border-slate-300"
            />
          </label>
          <label className="block text-sm">
            <span className="block mb-1 font-medium text-slate-700">End date</span>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value }))}
              className="w-full border rounded-md px-3 py-2 text-sm border-slate-300"
            />
          </label>
          {user.role !== 'BASE_COMMANDER' && (
            <Select
              label="Base"
              value={filters.baseId}
              onChange={(e) => setFilters((f) => ({ ...f, baseId: e.target.value }))}
            >
              <option value="">All bases</option>
              {visibleBases.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          )}
          <Select
            label="Equipment type"
            value={filters.equipmentTypeId}
            onChange={(e) => setFilters((f) => ({ ...f, equipmentTypeId: e.target.value }))}
          >
            <option value="">All equipment</option>
            {equipmentTypes.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      <div className="h-6" />

      {loading || !summary ? (
        <Spinner />
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <MetricCard label="Opening Balance" value={summary.openingBalance} />
            <MetricCard label="Closing Balance" value={summary.closingBalance} accent="text-[var(--color-brand)]" />
            <MetricCard label="Net Movement" value={summary.netMovement} onClick={() => setShowMovementModal(true)} accent="text-blue-700" />
            <MetricCard label="Total Purchases" value={summary.totalPurchases} />
            <MetricCard label="Transfer In" value={summary.transferIn} accent="text-green-700" />
            <MetricCard label="Transfer Out" value={summary.transferOut} accent="text-amber-700" />
            <MetricCard
              label="Assigned Assets"
              value={summary.assignedOutstanding}
              subtitle={`${summary.assignedDelta >= 0 ? '+' : ''}${summary.assignedDelta} this period`}
            />
            <MetricCard label="Expended Assets" value={summary.totalExpended} accent="text-red-700" />
          </div>

          <Modal open={showMovementModal} onClose={() => setShowMovementModal(false)} title="Net Movement Breakdown">
            <div className="space-y-3 text-sm">
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500">Purchases</span>
                <span className="font-semibold">+{summary.totalPurchases}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500">Transfer In</span>
                <span className="font-semibold text-green-700">+{summary.transferIn}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500">Transfer Out</span>
                <span className="font-semibold text-amber-700">-{summary.transferOut}</span>
              </div>
              <div className="flex justify-between pt-1 font-semibold">
                <span>Net Movement</span>
                <span>{summary.netMovement}</span>
              </div>
            </div>
          </Modal>
        </>
      )}
    </Layout>
  );
}
