import api from "./api.js";
import * as mockCertificateService from "./mockCertificateService.js";

const useMocks = import.meta.env.VITE_USE_MOCKS !== "false";

export async function getCertificates() {
  if (useMocks) {
    return mockCertificateService.getCertificates();
  }

  const response = await api.get("/certificates?limit=100");
  if (Array.isArray(response)) return response;
  return response?.data || [];
}

export async function verifyCertificate(code) {
  if (useMocks) {
    return mockCertificateService.verifyCertificate(code);
  }

  return api.get(`/certificates/verify/${encodeURIComponent(code)}`);
}
