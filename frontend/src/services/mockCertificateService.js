import { demoCertificates } from "../data/assessments.js";

export async function getCertificates() {
  return demoCertificates;
}

export async function verifyCertificate(code) {
  return (
    demoCertificates.find(
      (certificate) => certificate.verificationCode?.toLowerCase() === String(code || "").toLowerCase(),
    ) || null
  );
}
