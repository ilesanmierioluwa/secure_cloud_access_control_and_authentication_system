import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { setAuthToken } from '../api/axios';
import { useAuth } from '../context/AuthContext';

export default function MFAEnrollPage() {
  const { user, refresh } = useAuth();
  const navigate = useNavigate();
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [secret, setSecret] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    const startEnroll = async () => {
      try {
        const { data } = await api.post('/auth/mfa/enroll');
        setQrDataUrl(data.qrCodeDataUrl);
        setSecret(data.secret);
      } catch (err) {
        if (err.response?.data?.code === 'MFA_ALREADY_ENABLED') {
          navigate('/dashboard');
        }
      }
    };
    startEnroll();
  }, [user, navigate]);

  const confirm = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/mfa/enroll/confirm', { totpCode: code });
      setSuccess('MFA enabled successfully! Redirecting...');
      await refresh();
      setTimeout(() => navigate('/dashboard'), 1500);
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid code');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 py-12 px-4">
      <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-1">MFA Enrollment</h2>
        <p className="text-gray-500 mb-6">Scan the QR code with your authenticator app</p>
        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4 text-sm">{error}</div>}
        {success && <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded mb-4 text-sm">{success}</div>}
        {qrDataUrl && (
          <div className="flex justify-center mb-4">
            <img src={qrDataUrl} alt="MFA QR Code" className="w-48 h-48 border rounded" />
          </div>
        )}
        <p className="text-xs text-gray-400 mb-4 text-center break-all">Secret: {secret || 'Loading...'}</p>
        <form onSubmit={confirm} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">6-digit Code</label>
            <input type="text" value={code} onChange={(e) => setCode(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="000000" maxLength={6} pattern="[0-9]{6}" required />
          </div>
          <button type="submit" disabled={loading}
            className="w-full bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 rounded-lg transition disabled:opacity-50">
            {loading ? 'Verifying...' : 'Confirm Enrollment'}
          </button>
        </form>
        <button onClick={() => navigate('/dashboard')} className="w-full text-sm text-gray-500 hover:text-gray-700 mt-3">Skip for now</button>
      </div>
    </div>
  );
}