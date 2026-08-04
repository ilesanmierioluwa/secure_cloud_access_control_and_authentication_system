import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

const REFRESH_PATH = '/auth/refresh';
let refreshPromise = null;
let authChangeListener = null;

export function setAuthToken(token) {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
}

export function onAuthChange(cb) {
  authChangeListener = cb;
}

async function doRefresh() {
  const { data } = await api.post(REFRESH_PATH);
  if (data.accessToken) {
    setAuthToken(data.accessToken);
    return data;
  }
  throw new Error('No access token returned');
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { response, config } = error;
    const isUnauthorized = response && response.status === 401;
    const isRefreshCall = config && config.url && config.url.startsWith(REFRESH_PATH);
    const alreadyRetried = config && config._retry;

    if (!isUnauthorized || isRefreshCall || alreadyRetried) {
      return Promise.reject(error);
    }

    config._retry = true;

    try {
      if (!refreshPromise) {
        refreshPromise = doRefresh().finally(() => {
          refreshPromise = null;
        });
      }
      const data = await refreshPromise;
      config.headers.Authorization = `Bearer ${data.accessToken}`;
      return api(config);
    } catch (refreshErr) {
      setAuthToken(null);
      if (authChangeListener) authChangeListener(false);
      return Promise.reject(refreshErr);
    }
  }
);

export default api;