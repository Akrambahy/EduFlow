import * as mockCertificateService from "./mockCertificateService.js";

const useMocks = import.meta.env.VITE_USE_MOCKS !== "false";

export async function getCertificates() {
  if (!useMocks) {
    throw new Error(
      "Real certificate API integration is not implemented yet. Enable VITE_USE_MOCKS to use demo certificates.",
    );
  }

  return mockCertificateService.getCertificates();
}
