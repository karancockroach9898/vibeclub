export function mediaConstraints(video = true) {
  const microphone = localStorage.getItem('vibeclub_mic_device');
  const camera = localStorage.getItem('vibeclub_camera_device');
  return {
    audio: microphone ? { deviceId: { ideal: microphone } } : true,
    video: video ? (camera ? { deviceId: { ideal: camera } } : true) : false,
  };
}
