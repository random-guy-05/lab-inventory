export const alertCategories = ['Stock', 'Expiration', 'Activity'];
export const defaultAlertPreferences = { muted: [], boxes: [], samples: [], documents: [], followedOnly: false };

function validIds(value) {
  return Array.isArray(value) && value.length <= 500 &&
    value.every((id) => typeof id === 'string' && id.length > 0 && id.length <= 200) &&
    new Set(value).size === value.length;
}

export function validAlertPreferences(value) {
  return value && typeof value.followedOnly === 'boolean' &&
    validIds(value.boxes) && validIds(value.samples) && validIds(value.documents) &&
    validIds(value.muted) && value.muted.every((category) => alertCategories.includes(category));
}

export function isFollowedActivity(entry, preferences) {
  return preferences.boxes.includes(entry.box) || preferences.boxes.includes(entry.destination) ||
    preferences.documents.includes(entry.document) ||
    (entry.ids ?? []).some((id) => preferences.samples.includes(id));
}
