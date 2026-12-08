import { useEffect, useState } from "react";
import { NavLink, useParams } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  CircleHelp,
  ShieldCheck,
} from "lucide-react";
import { verifyCertificate } from "../services/certificateService.js";
import { PRODUCT_NAME } from "../utils/constants.js";
import { BrandMark } from "../components/common/index.js";

export default function VerifyPage() {
  const { code } = useParams();
  const [loadResult, setLoadResult] = useState({ key: null });
  const [retryCount, setRetryCount] = useState(0);
  const requestKey = `${code}:${retryCount}`;

  useEffect(() => {
    let cancelled = false;

    verifyCertificate(code)
      .then((certificate) => {
        if (!cancelled) setLoadResult({ key: requestKey, certificate });
      })
      .catch((err) => {
        if (!cancelled) {
          if (err?.status === 404) {
            setLoadResult({ key: requestKey, certificate: null });
            return;
          }
          setLoadResult({ key: requestKey, error: err.message });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey]);

  const loading = loadResult.key !== requestKey;
  const error = loading ? "" : loadResult.error;
  const item = loading || error ? null : loadResult.certificate || null;
  return (
    <main className="verify-screen">
      <NavLink to="/" className="verify-brand">
        <BrandMark />
        <span className="brand-name">
          {PRODUCT_NAME.toLowerCase()}
          <span>.</span>
        </span>
      </NavLink>
      <section className="verify-card">
        <span className="verify-icon">
          {item ? <ShieldCheck size={25} /> : <CircleHelp size={25} />}
        </span>
        <span className="eyebrow">CREDENTIAL VERIFICATION</span>
        {loading ? (
          <>
            <h1>Checking credential…</h1>
            <p role="status">Loading verification details.</p>
          </>
        ) : error ? (
          <>
            <h1>Verification is unavailable.</h1>
            <p role="alert">{error}</p>
            <button
              type="button"
              className="button button-outline button-sm"
              onClick={() => setRetryCount((count) => count + 1)}
            >
              Retry
            </button>
          </>
        ) : item ? (
          <>
            <h1>This achievement is verified.</h1>
            <p>This credential is listed as active in the EduFlow records.</p>
            <div className="verify-details">
              <span>
                Recipient<strong>{item.studentName}</strong>
              </span>
              <span>
                Achievement<strong>{item.courseName}</strong>
              </span>
              <span>
                Status
                <strong className="verified-status">
                  <CheckCircle2 size={15} /> {item.status === "revoked" ? "Revoked" : "Active"}
                </strong>
              </span>
            </div>
          </>
        ) : (
          <>
            <h1>We couldn’t find this credential.</h1>
            <p>
              Check the verification code and try again. Only limited public
              information is shown here.
            </p>
          </>
        )}
        <span className="verify-code">{code}</span>
        <NavLink to="/" className="text-link">
          Return to EduFlow <ArrowRight size={14} />
        </NavLink>
      </section>
      <p className="verify-foot">
        EduFlow shares only the minimum information needed to verify a
        credential.
      </p>
    </main>
  );
}
