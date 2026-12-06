export interface LocalProfile {
  name: string;
  photoDataUrl: string | null;
}

export const PROFILE_STORAGE_KEY = 'traker_profile_v1';
export const MAX_PROFILE_NAME_LENGTH = 60;
const AVATAR_OUTPUT_SIZE = 256;

const SAFE_DATA_IMAGE_PATTERN = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[a-zA-Z0-9+/=]+$/i;

export function sanitizeProfile(raw: Partial<LocalProfile> | null | undefined): LocalProfile {
  const name =
    typeof raw?.name === 'string' ? raw.name.slice(0, MAX_PROFILE_NAME_LENGTH) : '';
  const photoDataUrl =
    typeof raw?.photoDataUrl === 'string' && SAFE_DATA_IMAGE_PATTERN.test(raw.photoDataUrl)
      ? raw.photoDataUrl
      : null;
  return { name, photoDataUrl };
}

export function loadLocalProfile(): LocalProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return { name: '', photoDataUrl: null };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { name: '', photoDataUrl: null };
    }
    return sanitizeProfile(parsed as Partial<LocalProfile>);
  } catch {
    return { name: '', photoDataUrl: null };
  }
}

export function saveLocalProfile(profile: LocalProfile): void {
  try {
    const clean = sanitizeProfile(profile);
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors
  }
}

export function compressProfileImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Selected file is not an image.'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const srcSize = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
        if (!srcSize) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Invalid image dimensions.'));
          return;
        }
        const sx = Math.floor(((img.naturalWidth || img.width) - srcSize) / 2);
        const sy = Math.floor(((img.naturalHeight || img.height) - srcSize) / 2);

        const canvas = document.createElement('canvas');
        canvas.width = AVATAR_OUTPUT_SIZE;
        canvas.height = AVATAR_OUTPUT_SIZE;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Canvas context unavailable.'));
          return;
        }

        ctx.drawImage(
          img,
          sx,
          sy,
          srcSize,
          srcSize,
          0,
          0,
          AVATAR_OUTPUT_SIZE,
          AVATAR_OUTPUT_SIZE
        );

        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode selected image.'));
    };

    img.src = objectUrl;
  });
}
