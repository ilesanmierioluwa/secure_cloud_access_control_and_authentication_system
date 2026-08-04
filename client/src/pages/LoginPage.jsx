import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ERROR_MAP = {
  MFA_INVALID: 'Invalid MFA code. Please try again.',
  RATE_LIMITED: 'Too many attempts. Please wait before trying again.',
};

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [mfaStep, setMfaStep] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = { username, password };
      if (mfaStep) payload.totpCode = totpCode;
      const result = await login(payload);
      if (result.mfaRequired) {
        setMfaStep(true);
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      const code = err.response?.data?.code;
      const msg = err.response?.data?.message || 'An error occurred';
      setError(ERROR_MAP[code] || msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 py-12 px-4">
      <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-1">Secure Cloud Access</h2>
        <p className="text-gray-500 mb-6">{mfaStep ? 'Enter your MFA code' : 'Sign in to your account'}</p>

        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4 text-sm">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!mfaStep ? (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Username or Email</label>
                <input type="text" value={username} onChange={(e) => setUsername(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required autoFocus />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required />
              </div>
            </>
          ) : (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">6-digit MFA Code</label>
              <input type="text" value={totpCode} onChange={(e) => setTotpCode(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="000000" maxLength={6} pattern="[0-9]{6}" autoFocus required />
            </div>
          )}

          <button type="submit" disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition disabled:opacity-50">
            {loading ? 'Loading...' : mfaStep ? 'Verify MFA' : 'Sign In'}
          </button>

          {mfaStep && (
            <button type="button" onClick={() => { setMfaStep(false); setTotpCode(''); setError(''); }}
              className="w-full text-sm text-gray-500 hover:text-gray-700 mt-2">
              Back to password step
            </button>
          )}
        </form>

        <div className="mt-6 text-center text-sm text-gray-500 space-y-1">
          <p>Demo: <strong>standard</strong> / <strong>manager</strong> / <strong>admin</strong></p>
          <p><Link to="/register" className="text-blue-600 hover:underline">Create an account</Link></p>
          <p><Link to="/reset-password" className="text-blue-600 hover:underline">Forgot password?</Link></p>
        </div>
      </div>
    </div>
  );
}