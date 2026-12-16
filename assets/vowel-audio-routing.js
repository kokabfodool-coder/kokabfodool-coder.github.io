import {approvedClips,vowelClipId} from './vowel-audio-review.js?v=2';
// Active approved and repaired clips are loudness-matched; versioned URLs prevent stale browser audio.
export const repairedFullClips=new Set([8,11,12,14,22,23,25,35,36,38,52,53,58,70,74,75,80,83]);
export const repairedPartialClips=new Set();
export function driveAudioSource(id){if(repairedFullClips.has(id)||repairedPartialClips.has(id))return '/assets/vowel-drive-audio-v4/'+id+'.mp3?v=2';return approvedClips.has(id)?'/assets/vowel-drive-audio-v3/'+id+'.mp3?v=2':null}
export function sharedAudioSource(src){const id=vowelClipId(src);if(id===null)return src;if(repairedPartialClips.has(id))return null;return driveAudioSource(id)}
