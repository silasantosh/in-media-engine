// Name a returned audio file by what the bytes are, not by what the request
// asked for. Sarvam's default container has changed between models, and a file
// called .mp3 that holds WAV bytes passes ffprobe (which reads content) while a
// stricter decoder can still fail or come out silent. RIFF is WAV, ID3 or a
// frame sync is MP3.
export const audioExtension = (buffer) => {
  const magic = buffer.subarray(0, 4).toString('latin1');
  if (magic.startsWith('RIFF')) return '.wav';
  if (magic.startsWith('ID3')) return '.mp3';
  if (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0) return '.mp3';
  if (magic.startsWith('OggS')) return '.ogg';
  if (buffer.subarray(4, 8).toString('latin1') === 'ftyp') return '.m4a';
  return '.bin';
};
