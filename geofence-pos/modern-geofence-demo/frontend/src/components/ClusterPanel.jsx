import { useState } from 'react';

export default function ClusterPanel({ clusterState, mongoState, mongoDocs, onConnect, onMongoConnect, onMongoInsert }) {
  const [form, setForm] = useState({
    name: 'Hackathon Cluster',
    host: 'localhost',
    port: 5432,
    database: 'geofence',
    username: 'Hackathon123',
    password: 'Hack@123',
  });
  const [submitting, setSubmitting] = useState(false);
  const [mongoForm, setMongoForm] = useState({
    uri: '',
    database: 'hackathon_db',
    collection: 'live_updates',
  });
  const [docForm, setDocForm] = useState({ key: '', value: '' });
  const [mongoSubmitting, setMongoSubmitting] = useState(false);
  const [insertSubmitting, setInsertSubmitting] = useState(false);

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === 'port' ? Number(value) : value,
    }));
  };

  const updateMongoField = (event) => {
    const { name, value } = event.target;
    setMongoForm((prev) => ({ ...prev, [name]: value }));
  };

  const updateDocField = (event) => {
    const { name, value } = event.target;
    setDocForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      setSubmitting(true);
      await onConnect(form);
    } finally {
      setSubmitting(false);
    }
  };

  const handleMongoConnect = async (event) => {
    event.preventDefault();
    try {
      setMongoSubmitting(true);
      await onMongoConnect(mongoForm);
    } finally {
      setMongoSubmitting(false);
    }
  };

  const handleMongoInsert = async (event) => {
    event.preventDefault();
    if (!docForm.key.trim() || !docForm.value.trim()) return;
    try {
      setInsertSubmitting(true);
      await onMongoInsert(docForm);
      setDocForm({ key: '', value: '' });
    } finally {
      setInsertSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
      <h3 className="text-base font-semibold text-slate-900">Cluster Connection</h3>
      <p className="mt-1 text-xs text-slate-500">Entered cluster credentials/config will be shown below.</p>

      <form className="mt-4 grid grid-cols-2 gap-3" onSubmit={handleSubmit}>
        <label className="col-span-2 text-xs text-slate-500">
          Cluster Name
          <input name="name" value={form.name} onChange={updateField} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </label>

        <label className="col-span-2 text-xs text-slate-500">
          Host
          <input name="host" value={form.host} onChange={updateField} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </label>

        <label className="text-xs text-slate-500">
          Port
          <input name="port" type="number" value={form.port} onChange={updateField} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </label>

        <label className="text-xs text-slate-500">
          Database
          <input name="database" value={form.database} onChange={updateField} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </label>

        <label className="text-xs text-slate-500">
          Username
          <input name="username" value={form.username} onChange={updateField} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </label>

        <label className="text-xs text-slate-500">
          Password
          <input name="password" type="password" value={form.password} onChange={updateField} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="col-span-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
        >
          {submitting ? 'Connecting...' : 'Connect Cluster'}
        </button>
      </form>

      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
        <p className="font-semibold text-slate-900">Current Cluster Info</p>
        <p className="mt-2">Name: {clusterState?.name || 'Not Connected'}</p>
        <p>Host: {clusterState?.host || '-'}</p>
        <p>Port: {clusterState?.port || '-'}</p>
        <p>Database: {clusterState?.database || '-'}</p>
        <p>Username: {clusterState?.username || '-'}</p>
        <p>Password: {clusterState?.masked_password || '-'}</p>
        <p className={`mt-2 font-semibold ${clusterState?.connected ? 'text-emerald-700' : 'text-amber-700'}`}>
          {clusterState?.message || 'No cluster connection attempted yet.'}
        </p>
      </div>

      <div className="mt-4 border-t border-slate-200 pt-4">
        <h4 className="text-sm font-semibold text-slate-900">MongoDB Cluster</h4>
        <p className="mt-1 text-xs text-slate-500">Connect MongoDB and write data from this dashboard.</p>

        <form className="mt-3 grid grid-cols-2 gap-3" onSubmit={handleMongoConnect}>
          <label className="col-span-2 text-xs text-slate-500">
            Mongo URI
            <input
              name="uri"
              value={mongoForm.uri}
              onChange={updateMongoField}
              placeholder="mongodb+srv://username:password@cluster0.xxxx.mongodb.net/?retryWrites=true&w=majority"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="text-xs text-slate-500">
            Database
            <input name="database" value={mongoForm.database} onChange={updateMongoField} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </label>
          <label className="text-xs text-slate-500">
            Collection
            <input name="collection" value={mongoForm.collection} onChange={updateMongoField} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </label>

          <button
            type="submit"
            disabled={mongoSubmitting}
            className="col-span-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
          >
            {mongoSubmitting ? 'Connecting Mongo...' : 'Connect MongoDB'}
          </button>
        </form>

        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
          <p className="font-semibold text-slate-900">Mongo Status</p>
          <p className="mt-2">Database: {mongoState?.database || '-'}</p>
          <p>Collection: {mongoState?.collection || '-'}</p>
          <p className={`mt-1 font-semibold ${mongoState?.connected ? 'text-emerald-700' : 'text-amber-700'}`}>
            {mongoState?.message || 'No MongoDB connection attempted yet.'}
          </p>
        </div>

        <form className="mt-3 grid grid-cols-2 gap-3" onSubmit={handleMongoInsert}>
          <label className="text-xs text-slate-500">
            Key
            <input name="key" value={docForm.key} onChange={updateDocField} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </label>
          <label className="text-xs text-slate-500">
            Value
            <input name="value" value={docForm.value} onChange={updateDocField} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </label>
          <button
            type="submit"
            disabled={insertSubmitting || !mongoState?.connected}
            className="col-span-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60"
          >
            {insertSubmitting ? 'Saving...' : 'Insert Into MongoDB'}
          </button>
        </form>

        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs font-semibold text-slate-900">Latest MongoDB Updates</p>
          <div className="mt-2 max-h-40 space-y-2 overflow-auto">
            {mongoDocs.length === 0 ? (
              <p className="text-xs text-slate-500">No records yet.</p>
            ) : (
              mongoDocs.map((doc) => (
                <div key={doc.id} className="rounded-lg border border-slate-200 bg-white p-2 text-xs">
                  <p className="font-semibold text-slate-900">{doc.key}</p>
                  <p className="text-slate-700">{doc.value}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{doc.created_at}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
