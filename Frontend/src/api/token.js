// Where the JWT lives on the client. The real API client will read this too.
const KEY = 'tally.token';

export const getToken = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};
export const setToken = (token) => {
  try {
    localStorage.setItem(KEY, token);
  } catch {
    /* storage unavailable */
  }
};
export const clearToken = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
};
