import AuthFrame from "../../components/nexora/AuthFrame";
import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  CheckCircle,
  Building2,
  ArrowRight,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import axios from "axios";
import { API_URL } from "../../config/api";

const SignUpSuccess = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session_id");

  const [status, setStatus] = useState<"verifying" | "success" | "error">(
    "verifying",
  );
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const verifyPayment = async () => {
      if (!sessionId) {
        setStatus("error");
        setErrorMsg(
          "No session ID found. If you completed payment, please try logging in.",
        );
        return;
      }

      try {
        await axios.post(
          `${API_URL}/api/stripe/verify-session`,
          { sessionId },
          { withCredentials: true },
        );
        setStatus("success");
        // Auto-redirect to login after 5 seconds
        setTimeout(() => navigate("/login"), 5000);
      } catch (err: any) {
        const msg = err.response?.data?.message || "Could not verify payment.";
        setStatus("error");
        setErrorMsg(msg);
      }
    };

    verifyPayment();
  }, [sessionId]);

  return (
    <AuthFrame>
      <div className="nx-eyebrow">YOUR NEXT CHAPTER</div>
      {status === "verifying" ? (
        <>
          <Loader2 className="animate-spin" />
          <h1>One moment.</h1>
          <p>Confirming your subscription with Stripe.</p>
        </>
      ) : status === "success" ? (
        <>
          <CheckCircle size={40} color="var(--nx-cyan)" />
          <h1>You're in your flow.</h1>
          <p>
            Your NEXORA subscription is active. Sign in to bring your workspace
            to life. We'll take you there in a moment.
          </p>
          <Link className="nx-button primary" to="/login">
            Continue to sign in <ArrowRight size={14} />
          </Link>
        </>
      ) : (
        <>
          <AlertTriangle size={30} color="var(--nx-accent)" />
          <h1>Let's take another look.</h1>
          <div role="alert" className="nx-auth-error">
            {errorMsg}
          </div>
          <Link to="/login" className="nx-button primary">
            Back to sign in
          </Link>
        </>
      )}
    </AuthFrame>
  );
};
export default SignUpSuccess;
