export function Loading({ label = 'Loading...' }) {
  return (
    <p role="status" className="hint" style={{ padding: '3rem 0', textAlign: 'center' }}>
      {label}
    </p>
  );
}

export function ErrorMessage({ children }) {
  return (
    <p role="alert" className="errorText" style={{ padding: '2rem 0' }}>
      {children}
    </p>
  );
}
