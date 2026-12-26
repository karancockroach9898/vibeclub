import { API_URL } from './api';

export function profileMediaUrl(user, kind) {
  const photo = kind === 'avatar' ? 'avatarPhoto' : 'coverPhoto';
  const version = kind === 'avatar' ? 'avatarVersion' : 'coverVersion';
  if (Object.prototype.hasOwnProperty.call(user || {}, photo)) return user[photo] || '';
  if (!user?._id || !user?.[version]) return '';
  return `${API_URL}/api/users/${encodeURIComponent(user._id)}/media/${kind}?v=${encodeURIComponent(user[version])}`;
}

export async function prepareProfileImage(file, kind) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a JPEG, PNG or WebP image.');
  }
  if (file.size > 12 * 1024 * 1024) throw new Error('Choose an image smaller than 12 MB.');
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const width = kind === 'avatar' ? 480 : 1200;
    const height = kind === 'avatar' ? 480 : 400;
    canvas.width = width;
    canvas.height = height;
    const scale = Math.max(width / bitmap.width, height / bitmap.height);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image editing is unavailable in this browser.');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, (width - bitmap.width * scale) / 2, (height - bitmap.height * scale) / 2, bitmap.width * scale, bitmap.height * scale);
    let result = canvas.toDataURL('image/jpeg', 0.82);
    for (let quality = 0.72; result.length > 390000 && quality >= 0.35; quality -= 0.1) {
      result = canvas.toDataURL('image/jpeg', quality);
    }
    if (result.length > 400000) throw new Error('This image is too detailed. Try a smaller photo.');
    return result;
  } finally {
    bitmap.close();
  }
}
