/*
|--------------------------------------------------------------------------
| PROFILE PHOTO & CHARACTER AVATAR HELPERS
|--------------------------------------------------------------------------
|
| Supports:
|  1. Built-in VehiCare character avatars (`avatar:<id>`) — portable across
|     devices, syncable to Laravel's VARCHAR(255) avatar column, zero network
|     dependency, and inclusive across Male, Female, All Genders, and Revy.
|  2. Remote HTTPS URLs (including Google Sign-In avatars and backend storage).
|  3. Inline base64 data URIs (gallery photos persisted in AsyncStorage).
*/

const DEVICE_LOCAL_URI = /^(file|content|ph|assets-library):\/\//i;
const REMOTE_URI = /^https?:\/\//i;
const DATA_IMAGE_URI = /^data:image\/[a-z0-9.+-]+;base64,/i;
const CHARACTER_AVATAR_URI = /^avatar:[a-z0-9_-]+$/i;
const STORAGE_ORIGIN = 'https://vehicare-backend-n3v4.onrender.com';

export const CHARACTER_AVATARS = [
  {
    id: 'avatar:male_1',
    name: 'Alex',
    category: 'Male',
    role: 'Pit Crew',
    source: require('../assets/avatars/avatar_male_1.jpg'),
  },
  {
    id: 'avatar:male_2',
    name: 'Marco',
    category: 'Male',
    role: 'Street Rider',
    source: require('../assets/avatars/avatar_male_2.jpg'),
  },
  {
    id: 'avatar:female_1',
    name: 'Maya',
    category: 'Female',
    role: 'Mechanic',
    source: require('../assets/avatars/avatar_female_1.jpg'),
  },
  {
    id: 'avatar:female_2',
    name: 'Chloe',
    category: 'Female',
    role: 'Cruiser',
    source: require('../assets/avatars/avatar_female_2.jpg'),
  },
  {
    id: 'avatar:neutral_1',
    name: 'Sam',
    category: 'All Genders',
    role: 'Driver',
    source: require('../assets/avatars/avatar_neutral_1.jpg'),
  },
  {
    id: 'avatar:neutral_2',
    name: 'Kai',
    category: 'All Genders',
    role: 'Explorer',
    source: require('../assets/avatars/avatar_neutral_2.jpg'),
  },
  {
    id: 'avatar:revy_wave',
    name: 'Revy',
    category: 'Mascot',
    role: 'Pit Fox',
    source: require('../assets/rev/rev_wave.png'),
  },
  {
    id: 'avatar:revy_wrench',
    name: 'Revy Pro',
    category: 'Mascot',
    role: 'Chief Tech',
    source: require('../assets/rev/rev_wrench.png'),
  },
];

export const DEFAULT_CHARACTER_AVATAR = 'avatar:revy_wave';

const AVATAR_SOURCE_MAP = CHARACTER_AVATARS.reduce((acc, item) => {
  acc[item.id] = item.source;
  return acc;
}, {});

// Picker settings that keep inline gallery photos compact (~20-60 KB).
export const PROFILE_PHOTO_PICKER_OPTIONS = {
  mediaType: 'photo',
  quality: 0.7,
  maxWidth: 320,
  maxHeight: 320,
  selectionLimit: 1,
  includeBase64: true,
};

export const isCharacterAvatarUri = uri =>
  typeof uri === 'string' && CHARACTER_AVATAR_URI.test(uri.trim());

export const getCharacterAvatarSource = uri => {
  if (!isCharacterAvatarUri(uri)) {
    return null;
  }
  return AVATAR_SOURCE_MAP[uri.trim().toLowerCase()] || null;
};

export const isDeviceLocalUri = uri =>
  typeof uri === 'string' && DEVICE_LOCAL_URI.test(uri.trim());

export const isDataImageUri = uri =>
  typeof uri === 'string' && DATA_IMAGE_URI.test(uri.trim());

const normalizePhotoCandidate = uri => {
  if (typeof uri !== 'string') {
    return '';
  }
  const trimmed = uri.trim();
  if (!trimmed) {
    return '';
  }
  if (trimmed.startsWith('/storage/') || trimmed.startsWith('storage/')) {
    const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    return `${STORAGE_ORIGIN}${cleanPath}`;
  }
  return trimmed;
};

export const isPersistablePhotoUri = uri => {
  const value = normalizePhotoCandidate(uri);
  if (!value) {
    return false;
  }
  return (
    CHARACTER_AVATAR_URI.test(value) ||
    REMOTE_URI.test(value) ||
    DATA_IMAGE_URI.test(value)
  );
};

export const isDisplayablePhotoUri = uri => {
  const value = normalizePhotoCandidate(uri);
  if (!value) {
    return false;
  }
  return (
    CHARACTER_AVATAR_URI.test(value) ||
    REMOTE_URI.test(value) ||
    DATA_IMAGE_URI.test(value) ||
    DEVICE_LOCAL_URI.test(value)
  );
};

/** Returns the first displayable photo/avatar identifier for a user. */
export const resolveProfilePhoto = user => {
  if (!user) {
    return null;
  }

  const candidates = [user.photoURL, user.photo_url, user.avatar];
  const match = candidates.map(normalizePhotoCandidate).find(isDisplayablePhotoUri);
  return match || null;
};

/**
 * Returns a deterministic default character avatar asset for any user so
 * profile pictures always render cleanly using VehiCare's character cast.
 */
export const getDefaultCharacterSource = user => {
  const seed = String(user?.email || user?.name || user?.displayName || 'vehicare');
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const selectable = CHARACTER_AVATARS.slice(0, 6);
  const picked = selectable[hash % selectable.length] || CHARACTER_AVATARS[0];
  return picked.source;
};

/**
 * Resolves a React Native `<Image source={...} />` from either a `user` object
 * or a raw URI / `avatar:<id>` string. Always falls back to a VehiCare character
 * when `fallbackToCharacter` is true so avatars never appear blank.
 */
export const resolveProfileImageSource = (
  userOrUri,
  { fallbackToCharacter = true } = {},
) => {
  const rawUri =
    typeof userOrUri === 'string'
      ? normalizePhotoCandidate(userOrUri)
      : resolveProfilePhoto(userOrUri);

  if (rawUri) {
    const charAsset = getCharacterAvatarSource(rawUri);
    if (charAsset) {
      return charAsset;
    }
    if (isDisplayablePhotoUri(rawUri)) {
      return { uri: rawUri };
    }
  }

  if (fallbackToCharacter) {
    return typeof userOrUri === 'object' && userOrUri
      ? getDefaultCharacterSource(userOrUri)
      : AVATAR_SOURCE_MAP[DEFAULT_CHARACTER_AVATAR];
  }

  return null;
};

/** Converts an image-picker asset into a displayable/persistable photo URI. */
export const toPersistablePhoto = asset => {
  if (!asset) {
    return null;
  }

  if (asset.base64) {
    const mime =
      typeof asset.type === 'string' && asset.type.startsWith('image/')
        ? asset.type
        : 'image/jpeg';
    return `data:${mime};base64,${asset.base64}`;
  }

  return asset.uri && isDisplayablePhotoUri(asset.uri) ? asset.uri : null;
};
