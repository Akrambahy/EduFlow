import api from "./api.js";
import * as mockSessionService from "./mockSessionService.js";

const useMocks = import.meta.env.VITE_USE_MOCKS !== "false";

async function getAll(path) {
  const response = await api.get(path);
  return response?.data || [];
}

export async function getSessions() {
  if (useMocks) {
    return mockSessionService.getSessions();
  }

  const data = await getAll("/sessions?limit=100");
  if (!data.length) {
    return mockSessionService.getSessions();
  }
  return data;
}
