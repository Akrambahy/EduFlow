import api from "./api.js";
import * as mockPeopleService from "./mockPeopleService.js";

const useMocks = import.meta.env.VITE_USE_MOCKS !== "false";

async function getAll(path) {
  const response = await api.get(path);
  return response?.data || [];
}

export async function getPeopleData() {
  if (useMocks) {
    return mockPeopleService.getPeopleData();
  }

  const [users, tracks] = await Promise.all([
    getAll("/users?limit=100").catch(() => []),
    getAll("/tracks?limit=100").catch(() => []),
  ]);

  if (!users.length) {
    return mockPeopleService.getPeopleData();
  }

  return { users, tracks };
}
