import {
  collection,
  doc,
  addDoc,
  onSnapshot
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { callAudio } from './callAudio';
import { supabaseDbService } from '../supabase/dbService';

const getCandidateKey = (cand: RTCIceCandidateInit) =>
  `${cand.sdpMid || ''}_${cand.sdpMLineIndex ?? ''}_${cand.candidate || ''}`;

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    {
      urls: [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
        'stun:stun2.l.google.com:19302',
        'stun:stun3.l.google.com:19302',
        'stun:stun4.l.google.com:19302'
      ]
    },
    { urls: ['stun:stun.cloudflare.com:3478'] },
    { urls: ['stun:stun.services.mozilla.com'] },
    // Metered TURN Relay - Essential for Cellular 4G/5G, Symmetric NAT, and Strict Firewalls
    {
      urls: [
        'turn:openrelay.metered.ca:80',
        'turn:openrelay.metered.ca:443',
        'turn:openrelay.metered.ca:443?transport=tcp'
      ],
      username: 'openrelayproject',
      credential: 'openrelayproject'
    }
  ],
  iceCandidatePoolSize: 0
};

/**
 * Optimizes Opus codec parameters in the SDP for studio-clear voice:
 * - usedtx=0: Disables discontinuous silence gating (prevents clipping the start/end of words)
 * - useinbandfec=1: Enables Forward Error Correction (recovers lost packets over fluctuating WiFi/cellular)
 * - minptime=10: Low-latency 10ms packetization
 * - maxaveragebitrate=64000: High-definition 64kbps Opus voice
 * - stereo=0: Clean mono speech (avoids comb filtering and phase cancellation)
 */
function optimizeAudioSdp(sdp: string): string {
  if (!sdp) return sdp;
  return sdp.replace(/(a=fmtp:\d+ .*)/g, (match) => {
    if (match.toLowerCase().includes('opus')) {
      let updated = match;
      if (!updated.includes('useinbandfec=1')) updated += ';useinbandfec=1';
      if (!updated.includes('minptime=')) updated += ';minptime=10';
      if (updated.includes('usedtx=1')) updated = updated.replace('usedtx=1', 'usedtx=0');
      else if (!updated.includes('usedtx=')) updated += ';usedtx=0';
      if (!updated.includes('maxaveragebitrate=')) updated += ';maxaveragebitrate=64000';
      if (!updated.includes('stereo=0')) updated += ';stereo=0;sprop-stereo=0';
      return updated;
    }
    return match;
  });
}

const AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true
};

export interface WebRtcController {
  localStream: MediaStream;
  peerConnection: RTCPeerConnection;
  toggleAudio: (enabled?: boolean) => boolean;
  toggleVideo: (enabled?: boolean) => boolean;
  enableCamera: () => Promise<MediaStream | null>;
  disableCamera: () => void;
  switchCamera: () => Promise<MediaStream | null>;
  setRemoteAnswer: (answer: RTCSessionDescriptionInit) => Promise<void>;
  addIceCandidate: (candidate: RTCIceCandidateInit) => Promise<void>;
  restartIce: () => void;
  cleanup: () => void;
}

/**
 * Caller establishes RTCPeerConnection and creates SDP Offer.
 * Pre-negotiates both audio and video transceivers so camera can be turned on/off dynamically.
 */
export async function createCallOffer(
  callId: string,
  isVideo: boolean,
  onRemoteStream: (stream: MediaStream) => void,
  onConnectionChange?: (state: RTCPeerConnectionState) => void,
  onRemoteCameraToggle?: (isCameraOn: boolean) => void
): Promise<{ controller: WebRtcController; offer: RTCSessionDescriptionInit }> {
  // Pre-unlock hardware audio context on user gesture
  callAudio.unlock();

  let localStream: MediaStream;
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('navigator.mediaDevices.getUserMedia is unavailable');
    }
    localStream = await navigator.mediaDevices.getUserMedia({
      audio: AUDIO_CONSTRAINTS,
      video: isVideo ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } : false
    });
  } catch (err) {
    console.warn('getUserMedia constrained failed, falling back to basic media:', err);
    try {
      localStream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: isVideo ? true : false
      });
    } catch (err2) {
      console.warn('getUserMedia basic video failed, falling back to audio only:', err2);
      try {
        localStream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: false
        });
      } catch (err3) {
        console.warn('Microphone permission blocked or unavailable, generating silent audio track to allow WebRTC handshake:', err3);
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const audioCtx = new AudioCtx();
          const osc = audioCtx.createOscillator();
          const dst = audioCtx.createMediaStreamDestination();
          const gain = audioCtx.createGain();
          gain.gain.value = 0;
          osc.connect(gain);
          gain.connect(dst);
          osc.start();
          localStream = dst.stream;
        } else {
          localStream = new MediaStream();
        }
      }
    }
  }

  // Ensure all microphone tracks are enabled and unmuted
  localStream.getAudioTracks().forEach((track) => {
    track.enabled = true;
  });

  const pc = new RTCPeerConnection(RTC_CONFIG);
  let currentFacingMode: 'user' | 'environment' = 'user';

  // Push local tracks into connection
  localStream.getTracks().forEach((track) => {
    try {
      pc.addTrack(track, localStream);
    } catch (e) {
      console.warn('Caller pc.addTrack notice:', e);
    }
  });

  // Pre-negotiate a video transceiver safely as sendrecv so camera can be turned on/off dynamically
  try {
    let videoTransceiver = pc.getTransceivers().find((t) => t.receiver?.track?.kind === 'video');
    if (!videoTransceiver) {
      pc.addTransceiver('video', { direction: 'sendrecv' });
    } else {
      videoTransceiver.direction = 'sendrecv';
    }
  } catch (e) {
    console.warn('Caller video transceiver notice:', e);
  }

  // Ensure audio transceiver direction is sendrecv
  try {
    pc.getTransceivers().forEach((transceiver) => {
      if (transceiver.receiver?.track?.kind === 'audio') {
        transceiver.direction = 'sendrecv';
      }
    });
  } catch (e) {
    console.warn('Caller audio transceiver notice:', e);
  }

  // Track aggregator ensures remote audio/video tracks are reliably merged into a single stream
  const remoteMediaStream: MediaStream = new MediaStream();
  pc.ontrack = (event) => {
    if (event.track) {
      event.track.enabled = true;
      if (!remoteMediaStream.getTracks().some((t) => t.id === event.track.id)) {
        remoteMediaStream.addTrack(event.track);
      }
      if (event.track.kind === 'video' && onRemoteCameraToggle) {
        onRemoteCameraToggle(true);
      }
    }
    if (event.streams && event.streams[0]) {
      event.streams[0].getTracks().forEach((track) => {
        track.enabled = true;
        if (!remoteMediaStream.getTracks().some((t) => t.id === track.id)) {
          remoteMediaStream.addTrack(track);
        }
        if (track.kind === 'video' && onRemoteCameraToggle) {
          onRemoteCameraToggle(true);
        }
      });
    }
    onRemoteStream(new MediaStream(remoteMediaStream.getTracks()));
  };

  if (onConnectionChange) {
    pc.onconnectionstatechange = () => {
      onConnectionChange(pc.connectionState);
    };
    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        onConnectionChange('connected');
      } else if (pc.iceConnectionState === 'failed') {
        onConnectionChange('failed');
      } else if (pc.iceConnectionState === 'disconnected') {
        onConnectionChange('disconnected');
      } else if (pc.iceConnectionState === 'closed') {
        onConnectionChange('closed');
      }
    };
  }

  // Candidate Queue: Holds callee candidates that arrive before the answer is processed
  const pendingCandidates: RTCIceCandidateInit[] = [];
  const seenCandidates = new Set<string>();
  let isRemoteDescriptionSet = false;

  const processCandidate = async (candidateData: RTCIceCandidateInit) => {
    if (!candidateData || !candidateData.candidate) return;
    const key = getCandidateKey(candidateData);
    if (seenCandidates.has(key)) return;
    seenCandidates.add(key);

    if (isRemoteDescriptionSet && pc.remoteDescription) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidateData));
      } catch (e) {
        console.warn('Caller direct addIceCandidate error:', e);
      }
    } else {
      pendingCandidates.push(candidateData);
    }
  };

  // Instantaneous Supabase Realtime WebSocket signaling channel
  const signaling = supabaseDbService.createCallSignalingChannel(callId, (event, payload) => {
    if (event === 'callee_ice' && payload) {
      processCandidate(payload);
    } else if (event === 'camera_toggle' && payload) {
      if (onRemoteCameraToggle) {
        onRemoteCameraToggle(Boolean(payload.isCameraOn));
      }
    } else if (event === 'call_ended') {
      if (onConnectionChange) {
        onConnectionChange('closed');
      }
    }
  });

  // Push caller candidates to Supabase Realtime broadcast and Firestore
  const callerCandidatesCol = collection(db, 'calls', callId, 'callerCandidates');
  pc.onicecandidate = (event) => {
    if (event.candidate) {
      const candJson = event.candidate.toJSON();
      signaling.sendSignal('caller_ice', candJson).catch(() => {});
      supabaseDbService.addCallCandidate(callId, 'caller', candJson).catch(() => {});
      try {
        addDoc(callerCandidatesCol, candJson).catch(() => {});
      } catch {}
    }
  };

  // Create offer without legacy conflicting options
  const rawOffer = await pc.createOffer();
  await pc.setLocalDescription(rawOffer);

  // Allow host and STUN ICE candidates to be gathered into the SDP description
  await new Promise<void>((resolve) => {
    if (pc.iceGatheringState === 'complete') {
      resolve();
      return;
    }
    const checkState = () => {
      if (pc.iceGatheringState === 'complete') {
        pc.removeEventListener('icegatheringstatechange', checkState);
        resolve();
      }
    };
    pc.addEventListener('icegatheringstatechange', checkState);
    setTimeout(() => {
      pc.removeEventListener('icegatheringstatechange', checkState);
      resolve();
    }, 750);
  });

  const flushCandidates = async () => {
    while (pendingCandidates.length > 0) {
      const cand = pendingCandidates.shift();
      if (cand) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        } catch (e) {
          console.warn('Error flushing caller candidate:', e);
        }
      }
    }
  };

  // Redundant listener for Callee Candidates on Firestore subcollection
  const calleeCandidatesCol = collection(db, 'calls', callId, 'calleeCandidates');
  let unsubCandidates = () => {};
  try {
    unsubCandidates = onSnapshot(calleeCandidatesCol, (snapshot) => {
      snapshot.docChanges().forEach(async (change) => {
        if (change.type === 'added') {
          const candidateData = change.doc.data() as RTCIceCandidateInit;
          processCandidate(candidateData);
        }
      });
    }, () => {});
  } catch {}

  const controller: WebRtcController = {
    localStream,
    peerConnection: pc,
    toggleAudio: (enabled) => {
      const audioTrack = localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = enabled !== undefined ? enabled : !audioTrack.enabled;
        return audioTrack.enabled;
      }
      return false;
    },
    toggleVideo: (enabled) => {
      const videoTrack = localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = enabled !== undefined ? enabled : !videoTrack.enabled;
        signaling.sendSignal('camera_toggle', { isCameraOn: videoTrack.enabled }).catch(() => {});
        return videoTrack.enabled;
      }
      // If no video track exists and trying to enable, turn camera on
      if (enabled === true || enabled === undefined) {
        controller.enableCamera().catch(() => {});
        return true;
      }
      return false;
    },
    enableCamera: async () => {
      try {
        let camStream: MediaStream;
        try {
          camStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: currentFacingMode, width: { ideal: 1280 }, height: { ideal: 720 } }
          });
        } catch {
          camStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: currentFacingMode }
          });
        }
        const newTrack = camStream.getVideoTracks()[0];
        if (!newTrack) return null;
        newTrack.enabled = true;

        // Clean up old video tracks
        localStream.getVideoTracks().forEach((t) => {
          localStream.removeTrack(t);
          t.stop();
        });
        localStream.addTrack(newTrack);

        const vTransceiver = pc.getTransceivers().find(
          (t) => t.receiver?.track?.kind === 'video' || t.sender?.track?.kind === 'video'
        );
        if (vTransceiver && vTransceiver.sender) {
          vTransceiver.direction = 'sendrecv';
          await vTransceiver.sender.replaceTrack(newTrack);
        } else {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
          if (sender) {
            await sender.replaceTrack(newTrack);
          } else {
            pc.addTrack(newTrack, localStream);
          }
        }

        signaling.sendSignal('camera_toggle', { isCameraOn: true }).catch(() => {});
        supabaseDbService.updateCall(callId, { type: 'video' }).catch(() => {});
        return localStream;
      } catch (err) {
        console.warn('enableCamera error:', err);
        return null;
      }
    },
    disableCamera: () => {
      localStream.getVideoTracks().forEach((t) => {
        localStream.removeTrack(t);
        t.stop();
      });
      const vTransceiver = pc.getTransceivers().find(
        (t) => t.receiver?.track?.kind === 'video' || t.sender?.track?.kind === 'video'
      );
      if (vTransceiver) {
        vTransceiver.sender.replaceTrack(null).catch(() => {});
      }
      signaling.sendSignal('camera_toggle', { isCameraOn: false }).catch(() => {});
    },
    switchCamera: async () => {
      try {
        currentFacingMode = currentFacingMode === 'user' ? 'environment' : 'user';
        let newStream: MediaStream;
        try {
          newStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: currentFacingMode, width: { ideal: 1280 }, height: { ideal: 720 } }
          });
        } catch {
          newStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: currentFacingMode }
          });
        }
        const newVideoTrack = newStream.getVideoTracks()[0];
        if (!newVideoTrack) return null;
        newVideoTrack.enabled = true;
        const oldVideoTrack = localStream.getVideoTracks()[0];

        if (oldVideoTrack) {
          localStream.removeTrack(oldVideoTrack);
          oldVideoTrack.stop();
        }
        localStream.addTrack(newVideoTrack);

        const vTransceiver = pc.getTransceivers().find(
          (t) => t.receiver?.track?.kind === 'video' || t.sender?.track?.kind === 'video'
        );
        if (vTransceiver && vTransceiver.sender) {
          await vTransceiver.sender.replaceTrack(newVideoTrack);
        } else {
          const sender = pc.getSenders().find((s) => s.track && s.track.kind === 'video');
          if (sender) {
            await sender.replaceTrack(newVideoTrack);
          }
        }
        return localStream;
      } catch (err) {
        console.warn('switchCamera error:', err);
        return null;
      }
    },
    setRemoteAnswer: async (answer) => {
      if (!pc.remoteDescription) {
        await pc.setRemoteDescription(new RTCSessionDescription(answer));
        isRemoteDescriptionSet = true;
        await flushCandidates();
      }
    },
    addIceCandidate: async (cand) => {
      await processCandidate(cand);
    },
    restartIce: () => {
      try {
        if (typeof (pc as any).restartIce === 'function') {
          (pc as any).restartIce();
        }
      } catch (e) {
        console.warn('Caller restartIce error:', e);
      }
    },
    cleanup: () => {
      try {
        signaling.sendSignal('call_ended').catch(() => {});
      } catch {}
      setTimeout(() => {
        signaling.close();
      }, 400);
      callAudio.stop();
      try {
        unsubCandidates();
      } catch {}
      localStream.getTracks().forEach((track) => track.stop());
      pc.close();
    }
  };

  const finalOffer = pc.localDescription || rawOffer;
  return {
    controller,
    offer: { type: finalOffer.type, sdp: finalOffer.sdp }
  };
}

/**
 * Callee answers RTCPeerConnection and returns SDP Answer.
 * Pre-negotiates both audio and video transceivers so camera can be toggled on/off dynamically.
 */
export async function answerCallOffer(
  callId: string,
  offer: RTCSessionDescriptionInit,
  isVideo: boolean,
  onRemoteStream: (stream: MediaStream) => void,
  onConnectionChange?: (state: RTCPeerConnectionState) => void,
  initialCallerCandidates?: any[],
  onRemoteCameraToggle?: (isCameraOn: boolean) => void
): Promise<{ controller: WebRtcController; answer: RTCSessionDescriptionInit }> {
  // Pre-unlock hardware audio context on user gesture
  callAudio.unlock();

  let localStream: MediaStream;
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('navigator.mediaDevices.getUserMedia is unavailable');
    }
    localStream = await navigator.mediaDevices.getUserMedia({
      audio: AUDIO_CONSTRAINTS,
      video: isVideo ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } : false
    });
  } catch (err) {
    console.warn('getUserMedia constrained failed on answer, falling back to basic media:', err);
    try {
      localStream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: isVideo ? true : false
      });
    } catch (err2) {
      console.warn('getUserMedia basic video failed on answer, falling back to audio only:', err2);
      try {
        localStream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: false
        });
      } catch (err3) {
        console.warn('Microphone permission blocked on answer, generating silent audio track:', err3);
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const audioCtx = new AudioCtx();
          const osc = audioCtx.createOscillator();
          const dst = audioCtx.createMediaStreamDestination();
          const gain = audioCtx.createGain();
          gain.gain.value = 0;
          osc.connect(gain);
          gain.connect(dst);
          osc.start();
          localStream = dst.stream;
        } else {
          localStream = new MediaStream();
        }
      }
    }
  }

  // Ensure all microphone tracks are enabled and unmuted
  localStream.getAudioTracks().forEach((track) => {
    track.enabled = true;
  });

  const pc = new RTCPeerConnection(RTC_CONFIG);
  let currentFacingMode: 'user' | 'environment' = 'user';

  // Track aggregator ensures remote audio/video tracks are reliably merged into a single stream
  const remoteMediaStream: MediaStream = new MediaStream();
  pc.ontrack = (event) => {
    if (event.track) {
      event.track.enabled = true;
      if (!remoteMediaStream.getTracks().some((t) => t.id === event.track.id)) {
        remoteMediaStream.addTrack(event.track);
      }
      if (event.track.kind === 'video' && onRemoteCameraToggle) {
        onRemoteCameraToggle(true);
      }
    }
    if (event.streams && event.streams[0]) {
      event.streams[0].getTracks().forEach((track) => {
        track.enabled = true;
        if (!remoteMediaStream.getTracks().some((t) => t.id === track.id)) {
          remoteMediaStream.addTrack(track);
        }
        if (track.kind === 'video' && onRemoteCameraToggle) {
          onRemoteCameraToggle(true);
        }
      });
    }
    onRemoteStream(new MediaStream(remoteMediaStream.getTracks()));
  };

  if (onConnectionChange) {
    pc.onconnectionstatechange = () => {
      onConnectionChange(pc.connectionState);
    };
    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        onConnectionChange('connected');
      } else if (pc.iceConnectionState === 'failed') {
        onConnectionChange('failed');
      } else if (pc.iceConnectionState === 'disconnected') {
        onConnectionChange('disconnected');
      } else if (pc.iceConnectionState === 'closed') {
        onConnectionChange('closed');
      }
    };
  }

  // Candidate Queue for Callee
  const pendingCandidates: RTCIceCandidateInit[] = [];
  const seenCandidates = new Set<string>();
  let isRemoteDescriptionSet = false;

  const processCandidate = async (candidateData: RTCIceCandidateInit) => {
    if (!candidateData || !candidateData.candidate) return;
    const key = getCandidateKey(candidateData);
    if (seenCandidates.has(key)) return;
    seenCandidates.add(key);

    if (isRemoteDescriptionSet && pc.remoteDescription) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidateData));
      } catch (e) {
        console.warn('Callee direct addIceCandidate error:', e);
      }
    } else {
      pendingCandidates.push(candidateData);
    }
  };

  // Instantaneous Supabase Realtime WebSocket signaling channel
  const signaling = supabaseDbService.createCallSignalingChannel(callId, (event, payload) => {
    if (event === 'caller_ice' && payload) {
      processCandidate(payload);
    } else if (event === 'camera_toggle' && payload) {
      if (onRemoteCameraToggle) {
        onRemoteCameraToggle(Boolean(payload.isCameraOn));
      }
    } else if (event === 'call_ended') {
      if (onConnectionChange) {
        onConnectionChange('closed');
      }
    }
  });

  // Set Caller's Remote Offer FIRST in Unified Plan
  await pc.setRemoteDescription(new RTCSessionDescription(offer));
  isRemoteDescriptionSet = true;

  // Bind local tracks to the instantiated transceivers safely
  localStream.getTracks().forEach((track) => {
    try {
      const existingTransceiver = pc.getTransceivers().find(
        (t) => t.receiver?.track?.kind === track.kind
      );
      if (existingTransceiver) {
        existingTransceiver.direction = 'sendrecv';
        existingTransceiver.sender.replaceTrack(track).catch(() => {});
      } else {
        pc.addTrack(track, localStream);
      }
    } catch (e) {
      console.warn('Callee addTrack notice:', e);
    }
  });

  // Ensure audio and video transceiver direction is sendrecv
  try {
    pc.getTransceivers().forEach((transceiver) => {
      if (transceiver.receiver?.track?.kind === 'audio') {
        transceiver.direction = 'sendrecv';
      } else if (transceiver.receiver?.track?.kind === 'video') {
        transceiver.direction = 'sendrecv';
      }
    });
  } catch (e) {
    console.warn('Callee transceiver notice:', e);
  }

  // Push callee candidates to Supabase Realtime broadcast and Firestore
  const calleeCandidatesCol = collection(db, 'calls', callId, 'calleeCandidates');
  pc.onicecandidate = (event) => {
    if (event.candidate) {
      const candJson = event.candidate.toJSON();
      signaling.sendSignal('callee_ice', candJson).catch(() => {});
      supabaseDbService.addCallCandidate(callId, 'callee', candJson).catch(() => {});
      try {
        addDoc(calleeCandidatesCol, candJson).catch(() => {});
      } catch {}
    }
  };

  // Create answer without SDP tampering
  const rawAnswer = await pc.createAnswer();
  await pc.setLocalDescription(rawAnswer);

  // Allow host and STUN ICE candidates to be gathered into the answer SDP description
  await new Promise<void>((resolve) => {
    if (pc.iceGatheringState === 'complete') {
      resolve();
      return;
    }
    const checkState = () => {
      if (pc.iceGatheringState === 'complete') {
        pc.removeEventListener('icegatheringstatechange', checkState);
        resolve();
      }
    };
    pc.addEventListener('icegatheringstatechange', checkState);
    setTimeout(() => {
      pc.removeEventListener('icegatheringstatechange', checkState);
      resolve();
    }, 750);
  });

  const flushCandidates = async () => {
    while (pendingCandidates.length > 0) {
      const cand = pendingCandidates.shift();
      if (cand) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        } catch (e) {
          console.warn('Error flushing callee candidate:', e);
        }
      }
    }
  };

  // Apply initial caller candidates
  if (Array.isArray(initialCallerCandidates)) {
    initialCallerCandidates.forEach((cand) => {
      processCandidate(cand);
    });
  }

  // Listener for Caller Candidates on Firestore subcollection
  const callerCandidatesCol = collection(db, 'calls', callId, 'callerCandidates');
  let unsubCandidates = () => {};
  try {
    unsubCandidates = onSnapshot(callerCandidatesCol, (snapshot) => {
      snapshot.docChanges().forEach(async (change) => {
        if (change.type === 'added') {
          const candidateData = change.doc.data() as RTCIceCandidateInit;
          processCandidate(candidateData);
        }
      });
    }, () => {});
  } catch {}

  // Flush any caller candidates that were queued
  await flushCandidates();

  const controller: WebRtcController = {
    localStream,
    peerConnection: pc,
    toggleAudio: (enabled) => {
      const audioTrack = localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = enabled !== undefined ? enabled : !audioTrack.enabled;
        return audioTrack.enabled;
      }
      return false;
    },
    toggleVideo: (enabled) => {
      const videoTrack = localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = enabled !== undefined ? enabled : !videoTrack.enabled;
        signaling.sendSignal('camera_toggle', { isCameraOn: videoTrack.enabled }).catch(() => {});
        return videoTrack.enabled;
      }
      if (enabled === true || enabled === undefined) {
        controller.enableCamera().catch(() => {});
        return true;
      }
      return false;
    },
    enableCamera: async () => {
      try {
        let camStream: MediaStream;
        try {
          camStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: currentFacingMode, width: { ideal: 1280 }, height: { ideal: 720 } }
          });
        } catch {
          camStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: currentFacingMode }
          });
        }
        const newTrack = camStream.getVideoTracks()[0];
        if (!newTrack) return null;
        newTrack.enabled = true;

        localStream.getVideoTracks().forEach((t) => {
          localStream.removeTrack(t);
          t.stop();
        });
        localStream.addTrack(newTrack);

        const vTransceiver = pc.getTransceivers().find(
          (t) => t.receiver?.track?.kind === 'video' || t.sender?.track?.kind === 'video'
        );
        if (vTransceiver && vTransceiver.sender) {
          vTransceiver.direction = 'sendrecv';
          await vTransceiver.sender.replaceTrack(newTrack);
        } else {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
          if (sender) {
            await sender.replaceTrack(newTrack);
          } else {
            pc.addTrack(newTrack, localStream);
          }
        }

        signaling.sendSignal('camera_toggle', { isCameraOn: true }).catch(() => {});
        supabaseDbService.updateCall(callId, { type: 'video' }).catch(() => {});
        return localStream;
      } catch (err) {
        console.warn('enableCamera error:', err);
        return null;
      }
    },
    disableCamera: () => {
      localStream.getVideoTracks().forEach((t) => {
        localStream.removeTrack(t);
        t.stop();
      });
      const vTransceiver = pc.getTransceivers().find(
        (t) => t.receiver?.track?.kind === 'video' || t.sender?.track?.kind === 'video'
      );
      if (vTransceiver) {
        vTransceiver.sender.replaceTrack(null).catch(() => {});
      }
      signaling.sendSignal('camera_toggle', { isCameraOn: false }).catch(() => {});
    },
    switchCamera: async () => {
      try {
        currentFacingMode = currentFacingMode === 'user' ? 'environment' : 'user';
        let newStream: MediaStream;
        try {
          newStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: currentFacingMode, width: { ideal: 1280 }, height: { ideal: 720 } }
          });
        } catch {
          newStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: currentFacingMode }
          });
        }
        const newVideoTrack = newStream.getVideoTracks()[0];
        if (!newVideoTrack) return null;
        newVideoTrack.enabled = true;
        const oldVideoTrack = localStream.getVideoTracks()[0];

        if (oldVideoTrack) {
          localStream.removeTrack(oldVideoTrack);
          oldVideoTrack.stop();
        }
        localStream.addTrack(newVideoTrack);

        const vTransceiver = pc.getTransceivers().find(
          (t) => t.receiver?.track?.kind === 'video' || t.sender?.track?.kind === 'video'
        );
        if (vTransceiver && vTransceiver.sender) {
          await vTransceiver.sender.replaceTrack(newVideoTrack);
        } else {
          const sender = pc.getSenders().find((s) => s.track && s.track.kind === 'video');
          if (sender) {
            await sender.replaceTrack(newVideoTrack);
          }
        }
        return localStream;
      } catch (err) {
        console.warn('switchCamera error:', err);
        return null;
      }
    },
    setRemoteAnswer: async () => {},
    addIceCandidate: async (cand) => {
      await processCandidate(cand);
    },
    restartIce: () => {
      try {
        if (typeof (pc as any).restartIce === 'function') {
          (pc as any).restartIce();
        }
      } catch (e) {
        console.warn('Caller restartIce error:', e);
      }
    },
    cleanup: () => {
      try {
        signaling.sendSignal('call_ended').catch(() => {});
      } catch {}
      setTimeout(() => {
        signaling.close();
      }, 400);
      callAudio.stop();
      try {
        unsubCandidates();
      } catch {}
      localStream.getTracks().forEach((track) => track.stop());
      pc.close();
    }
  };

  const finalAnswer = pc.localDescription || rawAnswer;
  return {
    controller,
    answer: { type: finalAnswer.type, sdp: finalAnswer.sdp }
  };
}
