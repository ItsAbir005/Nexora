import AuthFrame from "../../components/nexora/AuthFrame";
import React, { useState } from "react";
import axios from "axios";
import { useNavigate, Link } from "react-router-dom";
import {
  User,
  Mail,
  Lock,
  Globe,
  ArrowRight,
  Building2,
  Sparkles,
  CheckCircle,
} from "lucide-react";

const SignUp = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    domain: "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await axios.post(
        "http://localhost:3000/api/auth/register",
        form,
        { withCredentials: true },
      );

      // Redirect to Stripe Checkout
      if (res.data.checkoutUrl) {
        window.location.href = res.data.checkoutUrl;
      } else {
        navigate("/signup/success");
      }
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          "Something went wrong. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthFrame>
      <div className="nx-eyebrow">GREAT WORK STARTS HERE</div>
      <h1>A space for your next big idea.</h1>
      <p>
        Create your workspace. Bring your team. Find your flow.
        <br />
        $29.99/month · Secure checkout with Stripe.
      </p>
      {error && (
        <div role="alert" className="nx-auth-error">
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit}>
        {[
          {
            label: "Workspace name",
            name: "name",
            type: "text",
            placeholder: "Your company or team",
          },
          {
            label: "Work email",
            name: "email",
            type: "email",
            placeholder: "you@company.com",
          },
          {
            label: "Password",
            name: "password",
            type: "password",
            placeholder: "Create a secure password",
          },
          {
            label: "Company domain (optional)",
            name: "domain",
            type: "text",
            placeholder: "yourcompany",
          },
        ].map((f) => (
          <label key={f.name}>
            {f.label}
            <input
              name={f.name}
              type={f.type}
              value={form[f.name as keyof typeof form]}
              onChange={handleChange}
              placeholder={f.placeholder}
              required={f.name !== "domain"}
              minLength={f.name === "password" ? 8 : undefined}
            />
          </label>
        ))}
        <button type="submit" className="nx-button primary" disabled={loading}>
          {loading
            ? "Creating workspace…"
            : "Create workspace & continue to payment"}
          <ArrowRight size={15} />
        </button>
      </form>
      <p className="nx-auth-foot">
        Already in your flow?{" "}
        <Link to="/login" className="nx-auth-link">
          Sign in
        </Link>
      </p>
    </AuthFrame>
  );
};
export default SignUp;
