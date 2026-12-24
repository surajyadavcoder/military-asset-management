import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import { Card, Table, Spinner, Badge } from '../components/ui';
import api from '../api/client';

const ENTITY_OPTIONS = ['Purchase', 'AssetTransfer', 'Assignment', 'Expenditure', 'User', 'Base', 'EquipmentType'];

export default function AuditLogs() {
  const [entityFilter, setEntityFilter] = useState('');
  const [data, setData] = useState({ data: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = {};
    if (entityFilter) params.entity = entityFilter;
    api
      .get('/audit-logs', { params })
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, [entityFilter]);

  return (
    <Layout title="Audit Logs">
      <Card
        title="System Activity"
        right={
          <select value={entityFilter} onChange={(e) => setEntityFilter(e.target.value)} className="border border-slate-300 rounded-md px-2 py-1 text-sm">
            <option value="">All entities</option>
            {ENTITY_OPTIONS.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
        }
      >
        {loading ? (
          <Spinner />
        ) : (
          <Table
            columns={[
              { key: 'created_at', header: 'Timestamp', render: (r) => new Date(r.created_at).toLocaleString() },
              { key: 'user_name', header: 'User', render: (r) => r.user_name || 'System' },
              { key: 'action', header: 'Action', render: (r) => <Badge tone="blue">{r.action}</Badge> },
              { key: 'entity', header: 'Entity', render: (r) => `${r.entity}${r.entity_id ? ` #${r.entity_id}` : ''}` },
              {
                key: 'details',
                header: 'Details',
                render: (r) => (
                  <span className="text-xs text-slate-500 font-mono break-all">
                    {r.details ? JSON.stringify(r.details).slice(0, 120) : '—'}
                  </span>
                ),
              },
            ]}
            rows={data.data}
            emptyMessage="No audit log entries yet."
          />
        )}
      </Card>
    </Layout>
  );
}
