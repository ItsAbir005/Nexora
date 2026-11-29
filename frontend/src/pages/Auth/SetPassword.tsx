import AuthFrame from "../../components/nexora/AuthFrame";
import React, { useState } from "react";
import axios from "axios";
import { useNavigate, useSearchParams } from "react-router-dom";

const SetPassword = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (!token) {
      setError("Invalid or missing setup token");
      return;
    }

    try {
      const res = await axios.post(
        "http://localhost:3000/api/auth/setPassword",
        {
          token,
          password,
        },
      );

      if (res.status === 200) {
        setSuccess(true);
        setTimeout(() => {
          navigate("/login");
        }, 2000); // Redirect to login after 2 seconds
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.message || "Something went wrong Setting Password",
      );
    }
  };

  return (
    <AuthFrame>
      <div className="nx-eyebrow">A FRESH START</div>
      <h1>Make it yours.</h1>
      <p>Set a secure password to join your NEXORA workspace.</p>
      {!token ? (
        <div role="alert" className="nx-auth-error">
          Your setup token is missing. Please open the invitation link from your
          email.
        </div>
      ) : success ? (
        <div role="status" className="nx-info">
          Password set. Taking you to sign in…
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          {error && (
            <div role="alert" className="nx-auth-error">
              {error}
            </div>
          )}
          <label>
            New password
            <input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </label>
          <label>
            Confirm password
            <input
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={6}
            />
          </label>
          <button className="nx-button primary" type="submit">
            Set password & find your flow
          </button>
        </form>
      )}
    </AuthFrame>
  );
};
export default SetPassword;
