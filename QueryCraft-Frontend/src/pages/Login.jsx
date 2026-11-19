import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import s from "./Login.module.css";

export default function Login() {
    const { user, loading, login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const destination = location.state?.from?.pathname || "/admin";

    if (!loading && user) return <Navigate to={destination} replace />;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        if (!email.trim() || !password) {
            setError("Enter your email and password.");
            return;
        }
        setSubmitting(true);
        try {
            await login(email, password);
            navigate(destination, { replace: true });
        } catch (err) {
            setError(err.message);
            setSubmitting(false);
        }
    };

    return (
        <main className={s.page}>
            <form className={s.panel} onSubmit={handleSubmit} noValidate>
                <h1 className={s.brand}>QueryCraft</h1>
                <p className="hint">
                    Sign in to build surveys and read the results.
                </p>

                <div>
                    <label className="label" htmlFor="email">
                        Email
                    </label>
                    <input
                        id="email"
                        type="email"
                        className="input"
                        autoComplete="username"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                    />
                </div>

                <div>
                    <label className="label" htmlFor="password">
                        Password
                    </label>
                    <input
                        id="password"
                        type="password"
                        className="input"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                </div>

                {error && (
                    <p role="alert" className="errorText">
                        {error}
                    </p>
                )}

                <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submitting}
                >
                    {submitting ? "Signing in..." : "Sign in"}
                </button>

                <p className={s.demo}>
                    Demo admin: <code>admin@example.com</code> /{" "}
                    <code>admin123</code>
                </p>
            </form>
        </main>
    );
}
