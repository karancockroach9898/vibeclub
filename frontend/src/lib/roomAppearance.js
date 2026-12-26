import { API_URL } from './api';

export function roomArtUrl(group, kind) {
  const version = kind === 'cover' ? group?.roomCoverVersion : group?.roomLogoVersion;
  return group?._id && version ? `${API_URL}/api/groups/${group._id}/art/${kind}?v=${version}` : '';
}
