import AuthFrame from "../../components/nexora/AuthFrame";
import React, { useState, useContext } from "react";
import axios from "axios";
import { GlobleContext } from "../../context/GlobleContext";
import { useNavigate, Link } from "react-router-dom";
import {
  Mail,
  Lock,
  ChevronDown,
  ArrowRight,
  Building2,
  AlertTriangle,
} from "lucide-react";

const Login = () => {
  const { setUser } = useContext(GlobleContext)!;
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: "", password: "", role: "ADMIN" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [subscriptionRequired, setSubscriptionRequired] = useState(false);
  const [payLoading, setPayLoading] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError("");
    setSubscriptionRequired(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSubscriptionRequired(false);

    try {
      const endpoint =
        form.role === "ADMIN"
          ? "http://localhost:3000/api/auth/login"
          : "http://localhost:3000/api/auth/employeeLogin";

      const res = await axios.post(
        endpoint,
        { email: form.email, password: form.password },
        { withCredentials: true },
      );

      // Extract the actual user object from the response (not the whole response)
      const role =
        res.data.role || res.data.employee?.role || res.data.tenant?.role;
      const userObj =
        res.data.employee || res.data.tenant || res.data.user || res.data;
      setUser(userObj);

      if (role === "ADMIN") navigate("/admin/dashboard");
      else if (role === "HR") navigate("/hr/dashboard");
      else if (role === "MANAGER") navigate("/manager/dashboard");
      else if (role === "EMPLOYEE") navigate("/employee/dashboard");
      else navigate("/");
    } catch (err: any) {
      const data = err.response?.data;
      if (err.response?.status === 402 && data?.subscriptionRequired) {
        setSubscriptionRequired(true);
      } else {
        setError(data?.message || "Invalid credentials. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRetryPayment = async () => {
    setPayLoading(true);
    try {
      const res = await axios.post(
        "http://localhost:3000/api/stripe/create-checkout",
        {},
        { withCredentials: true },
      );
      window.location.href = res.data.url;
    } catch (err: any) {
      setError("Could not start payment. Please try again.");
      setPayLoading(false);
    }
  };

  return (
    <AuthFrame>
      <div className="nx-eyebrow">WELCOME TO YOUR NEXT CHAPTER</div>
      <h1>Welcome back.</h1>
      <p>Your momentum is right where you left it.</p>
      {error && (
        <div role="alert" className="nx-auth-error">
          {error}
        </div>
      )}
      {subscriptionRequired ? (
        <div className="nx-auth-error">
          <p>Your subscription needs to be activated to continue.</p>
          <button
            onClick={handleRetryPayment}
            disabled={payLoading}
            className="nx-button primary"
          >
            {payLoading ? "Opening checkout…" : "Complete payment"}
          </button>
        </div>
      ) : null}
      <form onSubmit={handleSubmit}>
        <label>
          Email address
          <input
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={handleChange}
            placeholder="you@company.com"
            required
          />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            value={form.password}
            onChange={handleChange}
            placeholder="Enter your password"
            required
          />
        </label>
        <label>
          Workspace role
          <select name="role" value={form.role} onChange={handleChange}>
            {["ADMIN", "HR", "MANAGER", "EMPLOYEE"].map((r) => (
              <option key={r} value={r}>
                {r.charAt(0) + r.slice(1).toLowerCase()}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="nx-button primary" disabled={loading}>
          {loading ? "Signing in…" : "Sign in to NEXORA"}
          <ArrowRight size={15} />
        </button>
      </form>
      <p className="nx-auth-foot">
        A fresh start?{" "}
        <Link to="/signup" className="nx-auth-link">
          Create your workspace
        </Link>
      </p>
    </AuthFrame>
  );
};
export default Login;
