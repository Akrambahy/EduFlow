import { demoTracks } from "../data/tracks.js";
import { demoUsers } from "../data/users.js";

export async function getPeopleData() {
  return { users: demoUsers, tracks: demoTracks };
}
