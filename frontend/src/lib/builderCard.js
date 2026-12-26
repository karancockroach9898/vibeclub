import { profileMediaUrl } from './profileMedia';

export async function downloadBuilderCard(user) {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 720;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  const gradient = ctx.createLinearGradient(0, 0, 1200, 720);
  gradient.addColorStop(0, '#28204f');
  gradient.addColorStop(1, '#6550c9');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1200, 720);
  ctx.fillStyle = '#d6caff';
  ctx.font = '600 24px system-ui';
  ctx.fillText('VIBECLUB / BUILDER CARD', 64, 62);
  const photo = profileMediaUrl(user, 'avatar');
  let image;
  if (photo) {
    image = await new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = photo;
    });
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(135, 175, 62, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = user.avatarColor || '#0f766e';
  ctx.fillRect(70, 110, 130, 130);
  if (image) ctx.drawImage(image, 73, 113, 124, 124);
  else {
    ctx.fillStyle = '#fff';
    ctx.font = '700 44px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText((user.name || 'B').split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase(), 135, 191);
    ctx.textAlign = 'left';
  }
  ctx.restore();
  ctx.fillStyle = '#fff';
  ctx.font = '700 54px system-ui';
  ctx.fillText(user.name || 'Builder', 64, 322, 1060);
  ctx.fillStyle = '#d6caff';
  ctx.font = '500 28px system-ui';
  ctx.fillText([user.roleBadge || 'Builder', user.location].filter(Boolean).join(' · '), 64, 370, 1060);
  ctx.fillStyle = '#fff';
  ctx.font = '600 24px system-ui';
  ctx.fillText('CURRENTLY BUILDING', 64, 452);
  ctx.font = '400 30px system-ui';
  ctx.fillText(user.currentlyBuilding || 'Exploring new ideas', 64, 497, 1060);
  const skills = Array.isArray(user.skills) ? user.skills : String(user.skills || '').split(',');
  ctx.fillStyle = '#d6caff';
  ctx.font = '500 24px system-ui';
  ctx.fillText(skills.map((s) => s.trim()).filter(Boolean).slice(0, 6).join('  •  '), 64, 582, 1060);
  ctx.fillText(user.profileSticker || '', 1060, 85);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not create image');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'vibeclub-builder-card.png';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
