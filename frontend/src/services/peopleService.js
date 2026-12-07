import * as mockPeopleService from "./mockPeopleService.js";

const useMocks = import.meta.env.VITE_USE_MOCKS !== "false";

export async function getPeopleData() {
  if (!useMocks) {
    throw new Error(
      "Real people API integration is not implemented yet. Enable VITE_USE_MOCKS to use demo people data.",
    );
  }

  return mockPeopleService.getPeopleData();
}
