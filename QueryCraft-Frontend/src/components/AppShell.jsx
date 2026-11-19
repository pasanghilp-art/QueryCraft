import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import s from "./AppShell.module.css";

export default function AppShell() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const handleSignOut = () => {
        logout();
        navigate("/login");
    };

    return (
        <div>
            <header className={s.header}>
                <div className={`container ${s.inner}`}>
                    <NavLink to="/admin" className={s.brand}>
                        QueryCraft
                    </NavLink>
                    <div className={s.right}>
                        <span className={s.user}>{user.email}</span>
                        <button
                            type="button"
                            className="btn btn-quiet btn-small"
                            onClick={handleSignOut}
                        >
                            Sign out
                        </button>
                    </div>
                </div>
            </header>
            <main className={`container ${s.main}`}>
                <Outlet />
            </main>
        </div>
    );
}
