import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { setAuthToken } from '../api/axios';
import { useAuth } from '../context/AuthContext';

function Tab({ label, active, onClick }) {
  return (
    <button onClick={onClick}
      className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${
        active ? 'bg-white text-blue-600 border border-gray-200 border-b-white' : 'text-gray-500 hover:text-gray-700'
      }`}>
      {label}
    </button>
  );
}

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [sessions, setSessions] = useState([]);
  const [stats, setStats] = useState(null);
  const [chainResult, setChainResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user?.role?.name !== 'admin') navigate('/dashboard');
  }, [user, navigate]);

  const loadUsers = async () => {
    try {
      const { data } = await api.get('/admin/users');
      setUsers(data.users);
    } catch (err) { setError(err.response?.data?.message || 'Failed'); }
  };

  const loadAuditLogs = async () => {
    try {
      const { data } = await api.get('/admin/audit-logs?limit=50');
      setAuditLogs(data.logs);
      setAuditTotal(data.total);
    } catch (err) { setError(err.response?.data?.message || 'Failed'); }
  };

  const loadSessions = async () => {
    try {
      const { data } = await api.get('/admin/sessions');
      setSessions(data.sessions);
    } catch (err) { setError(err.response?.data?.message || 'Failed'); }
  };

  const loadStats = async () => {
    try {
      const { data } = await api.get('/admin/stats');
      setStats(data);
    } catch (err) { setError(err.response?.data?.message || 'Failed'); }
  };

  const loadChain = async () => {
    try {
      const { data } = await api.get('/admin/audit-chain/verify');
      setChainResult(data);
    } catch (err) { setError(err.response?.data?.message || 'Failed'); }
  };

  useEffect(() => {
    loadUsers();
    loadStats();
  }, []);

  const switchTab = (t) => {
    setTab(t);
    setError('');
    if (t === 'audit') loadAuditLogs();
    if (t === 'sessions') loadSessions();
    if (t === 'chain') loadChain();
  };

  const handleUserAction = async (id, action) => {
    setLoading(true);
    try {
      await api.patch(`/admin/users/${id}`, action);
      await loadUsers();
      await loadSessions();
    } catch (err) { setError(err.response?.data?.message || 'Action failed'); }
    setLoading(false);
  };

  const forceLogout = async (userId) => {
    setLoading(true);
    try {
      await api.post('/admin/sessions/force-logout', { userId });
      await loadSessions();
    } catch (err) { setError(err.response?.data?.message || 'Failed'); }
    setLoading(false);
  };

  const renderUsers = () => (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-gray-600">
          <tr>
            <th className="text-left px-3 py-2">Username</th>
            <th className="text-left px-3 py-2">Email</th>
            <th className="text-left px-3 py-2">Role</th>
            <th className="text-left px-3 py-2">MFA</th>
            <th className="text-left px-3 py-2">Status</th>
            <th className="text-left px-3 py-2">Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className="border-t border-gray-100">
              <td className="px-3 py-2 font-medium">{u.username}</td>
              <td className="px-3 py-2 text-gray-500">{u.email}</td>
              <td className="px-3 py-2"><span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">{u.role?.name}</span></td>
              <td className="px-3 py-2">{u.mfa_enabled ? 'Yes' : 'No'}</td>
              <td className="px-3 py-2">
                {u.is_locked ? <span className="text-red-600">Locked</span> : u.is_disabled ? <span className="text-gray-400">Disabled</span> : <span className="text-green-600">Active</span>}
              </td>
              <td className="px-3 py-2 flex gap-2">
                {u.is_locked && <button onClick={() => handleUserAction(u.id, { unlock: true })} className="text-xs text-blue-600 hover:underline">Unlock</button>}
                <button onClick={() => handleUserAction(u.id, { is_disabled: !u.is_disabled })} className="text-xs text-red-600 hover:underline">
                  {u.is_disabled ? 'Enable' : 'Disable'}
                </button>
                <button onClick={() => forceLogout(u.id)} className="text-xs text-orange-600 hover:underline">Logout</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const renderAudit = () => (
    <div>
      <p className="text-sm text-gray-500 mb-3">Total entries: {auditTotal}</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th className="text-left px-3 py-2">Type</th>
              <th className="text-left px-3 py-2">IP</th>
              <th className="text-left px-3 py-2">Time</th>
              <th className="text-left px-3 py-2">User Agent</th>
            </tr>
          </thead>
          <tbody>
            {auditLogs.map((l) => (
              <tr key={l.id} className="border-t border-gray-100">
                <td className="px-3 py-2"><span className={`text-xs px-2 py-0.5 rounded-full ${l.event_type?.includes('failed') || l.event_type?.includes('denied') ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>{l.event_type}</span></td>
                <td className="px-3 py-2 text-gray-500">{l.ip_address}</td>
                <td className="px-3 py-2 text-gray-500">{new Date(l.created_at).toLocaleString()}</td>
                <td className="px-3 py-2 text-gray-400 truncate max-w-xs">{l.user_agent}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderSessions = () => (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-gray-600">
          <tr>
            <th className="text-left px-3 py-2">User</th>
            <th className="text-left px-3 py-2">IP</th>
            <th className="text-left px-3 py-2">Device</th>
            <th className="text-left px-3 py-2">Issued</th>
            <th className="text-left px-3 py-2">Expires</th>
            <th className="text-left px-3 py-2">Action</th>
          </tr>
        </thead>
        <tbody>
          {sessions.map((s) => (
            <tr key={s.id} className="border-t border-gray-100">
              <td className="px-3 py-2 font-medium">{s.user?.username || 'N/A'}</td>
              <td className="px-3 py-2 text-gray-500">{s.ip_address}</td>
              <td className="px-3 py-2 text-gray-500 truncate max-w-xs">{s.device_info}</td>
              <td className="px-3 py-2 text-gray-500">{new Date(s.issued_at).toLocaleString()}</td>
              <td className="px-3 py-2 text-gray-500">{new Date(s.expires_at).toLocaleString()}</td>
              <td className="px-3 py-2">
                <button onClick={() => forceLogout(s.user_id)} className="text-xs text-red-600 hover:underline">Force Logout</button>
              </td>
            </tr>
          ))}
          {sessions.length === 0 && <tr><td colSpan={6} className="px-3 py-4 text-center text-gray-400">No active sessions</td></tr>}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-100">
      <nav className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <h1 className="text-lg font-bold text-gray-900">Admin Dashboard</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">{user?.username}</span>
            <button onClick={() => navigate('/dashboard')} className="text-sm text-blue-600 hover:underline">Dashboard</button>
            <button onClick={() => { api.post('/auth/logout'); navigate('/login'); }} className="text-sm text-red-600 hover:underline">Logout</button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
            <div className="bg-white rounded-lg border border-gray-200 p-4"><p className="text-2xl font-bold text-gray-900">{stats.totalUsers}</p><p className="text-xs text-gray-500">Total Users</p></div>
            <div className="bg-white rounded-lg border border-gray-200 p-4"><p className="text-2xl font-bold text-red-600">{stats.failedLogins24h}</p><p className="text-xs text-gray-500">Failed Logins (24h)</p></div>
            <div className="bg-white rounded-lg border border-gray-200 p-4"><p className="text-2xl font-bold text-orange-600">{stats.lockedAccounts}</p><p className="text-xs text-gray-500">Locked Accounts</p></div>
            <div className="bg-white rounded-lg border border-gray-200 p-4"><p className="text-2xl font-bold text-green-600">{stats.activeSessions}</p><p className="text-xs text-gray-500">Active Sessions</p></div>
            <div className="bg-white rounded-lg border border-gray-200 p-4"><p className="text-2xl font-bold text-purple-600">{stats.totalResources}</p><p className="text-xs text-gray-500">Resources</p></div>
          </div>
        )}

        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4 text-sm">{error}</div>}

        {/* Tabs */}
        <div className="flex gap-1 mb-0">
          <Tab label="Users" active={tab === 'users'} onClick={() => switchTab('users')} />
          <Tab label="Audit Logs" active={tab === 'audit'} onClick={() => switchTab('audit')} />
          <Tab label="Active Sessions" active={tab === 'sessions'} onClick={() => switchTab('sessions')} />
          <Tab label="Audit Chain" active={tab === 'chain'} onClick={() => switchTab('chain')} />
        </div>

        <div className="bg-white border border-gray-200 rounded-b-lg rounded-tr-lg p-4 min-h-[300px]">
          {tab === 'users' && renderUsers()}
          {tab === 'audit' && renderAudit()}
          {tab === 'sessions' && renderSessions()}
          {tab === 'chain' && (
            <div className="text-center py-8">
              {chainResult ? (
                <div>
                  <h3 className={`text-lg font-bold ${chainResult.valid ? 'text-green-600' : 'text-red-600'}`}>
                    {chainResult.valid ? 'Audit Chain is Valid' : 'Chain is Broken'}
                  </h3>
                  <p className="text-gray-500 mt-2">{chainResult.message}</p>
                  <p className="text-sm text-gray-400 mt-1">{chainResult.totalEntries} entries</p>
                </div>
              ) : (
                <button onClick={loadChain} className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition">
                  Verify Audit Chain
                </button>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}