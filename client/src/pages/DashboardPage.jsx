import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api, { setAuthToken } from '../api/axios';
import { useAuth } from '../context/AuthContext';

const TYPE_COLORS = { file: 'bg-blue-100 text-blue-800', server: 'bg-green-100 text-green-800', setting: 'bg-purple-100 text-purple-800' };
const SCOPE_LABELS = { own: 'Private', team: 'Team', all: 'Organization' };

function ResourceCard({ resource }) {
  return (
    <div className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition">
      <div className="flex items-center justify-between mb-2">
        <h3 className="font-medium text-gray-900">{resource.name}</h3>
        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${TYPE_COLORS[resource.type] || 'bg-gray-100 text-gray-700'}`}>
          {resource.type}
        </span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-500">{SCOPE_LABELS[resource.visibility_scope] || resource.visibility_scope}</span>
        {resource.description && <span className="text-xs text-gray-400">{resource.description}</span>}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user, refresh } = useAuth();
  const [resources, setResources] = useState([]);
  const [error, setError] = useState('');
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    (async () => {
      setFetching(true);
      try {
        const { data } = await api.get('/resources');
        setResources(data.resources);
      } catch (err) {
        if (err.response?.status === 401) {
          const r = await refresh();
          if (r) {
            setAuthToken(r.accessToken);
            const retry = await api.get('/resources');
            setResources(retry.data.resources);
            return;
          }
        }
        setError('Failed to load resources');
      } finally {
        setFetching(false);
      }
    })();
  }, [refresh]);

  return (
    <div className="min-h-screen bg-gray-100">
      <nav className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <h1 className="text-lg font-bold text-gray-900">Secure Cloud Access</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">{user?.username} ({user?.role?.name || 'user'})</span>
            <Link to="/mfa-enroll" className="text-sm text-blue-600 hover:underline">MFA Setup</Link>
            {user?.role?.name === 'admin' && <Link to="/admin" className="text-sm text-blue-600 hover:underline">Admin</Link>}
            <Link to="/login" onClick={() => api.post('/auth/logout').catch(() => {})} className="text-sm text-red-600 hover:underline">Logout</Link>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 py-8">
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-gray-900">Cloud Resources</h2>
          <p className="text-sm text-gray-500">
            Showing resources visible to your role ({user?.role?.name || 'unknown'})
          </p>
        </div>

        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4 text-sm">{error}</div>}

        {fetching ? (
          <p className="text-gray-500">Loading resources...</p>
        ) : resources.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
            <p className="text-gray-500">No resources visible to your role.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {resources.map((r) => (
              <ResourceCard key={r._id} resource={r} />
            ))}
          </div>
        )}

        <div className="mt-8 bg-white border border-gray-200 rounded-lg p-4">
          <h3 className="font-semibold text-gray-900 mb-2">Your Account</h3>
          <div className="text-sm text-gray-600 space-y-1">
            <p>Username: {user?.username}</p>
            <p>Email: {user?.email}</p>
            <p>MFA: {user?.mfa_enabled ? 'Enabled' : 'Not enabled'}</p>
            <p>Last login: {user?.last_login_at ? new Date(user.last_login_at).toLocaleString() : 'N/A'}</p>
          </div>
        </div>
      </main>
    </div>
  );
}