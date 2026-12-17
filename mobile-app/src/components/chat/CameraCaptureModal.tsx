import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Platform,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';

interface CameraCaptureModalProps {
  visible: boolean;
  onClose: () => void;
  onCapture: (captured: { uri: string; fileName: string; mimeType: string }) => void;
  onFallbackPicker?: () => void;
}

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  visible,
  onClose,
  onCapture,
  onFallbackPicker,
}) => {
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [isStarting, setIsStarting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const videoRef = useRef<any>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      try {
        videoRef.current.srcObject = null;
      } catch {
        // ignore
      }
    }
  }, []);

  useEffect(() => {
    if (!visible || Platform.OS !== 'web') {
      stopStream();
      return;
    }

    let cancelled = false;

    const startCamera = async () => {
      setIsStarting(true);
      setErrorMsg(null);
      stopStream();

      const nav = typeof navigator !== 'undefined' ? navigator : undefined;
      if (!nav?.mediaDevices?.getUserMedia) {
        if (!cancelled) {
          setIsStarting(false);
          setErrorMsg(
            'Live camera access requires HTTPS or a supported browser. You can still use the device camera capture below.'
          );
        }
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await nav.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: facingMode },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch {
          // Fallback without facingMode constraint (e.g., single desktop webcam)
          stream = await nav.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setIsStarting(false);
      } catch (err: any) {
        if (!cancelled) {
          setIsStarting(false);
          const name = err?.name || '';
          if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
            setErrorMsg('Camera permission was denied. Allow camera access in your browser and retry.');
          } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
            setErrorMsg('No camera device was detected on this device.');
          } else {
            setErrorMsg('Unable to start camera preview right now.');
          }
        }
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [visible, facingMode, retryCount, stopStream]);

  const handleVideoRef = useCallback((el: any) => {
    videoRef.current = el;
    if (el && streamRef.current && el.srcObject !== streamRef.current) {
      el.srcObject = streamRef.current;
      el.play?.().catch(() => {});
    }
  }, []);

  const handleTakePhoto = useCallback(() => {
    if (Platform.OS !== 'web') return;
    const video = videoRef.current as HTMLVideoElement | null;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    stopStream();
    onCapture({
      uri: dataUrl,
      fileName: `camera_${Date.now()}.jpg`,
      mimeType: 'image/jpeg',
    });
  }, [facingMode, onCapture, stopStream]);

  const handleClose = useCallback(() => {
    stopStream();
    onClose();
  }, [onClose, stopStream]);

  if (!visible || Platform.OS !== 'web') return null;

  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="slide"
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <SafeAreaView style={styles.container}>
        {/* Top Controls */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={handleClose} style={styles.circleBtn} activeOpacity={0.75}>
            <FontAwesome name="times" size={20} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.title}>Camera</Text>
          <TouchableOpacity
            onPress={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
            style={styles.circleBtn}
            activeOpacity={0.75}
          >
            <FontAwesome name="refresh" size={17} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Live Viewfinder */}
        <View style={styles.stage}>
          {!errorMsg &&
            React.createElement('video', {
              ref: handleVideoRef,
              autoPlay: true,
              playsInline: true,
              muted: true,
              style: {
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                transform: facingMode === 'user' ? 'scaleX(-1)' : 'none',
                display: 'block',
              },
            })}

          {isStarting && !errorMsg && (
            <View style={styles.overlayCenter}>
              <ActivityIndicator size="large" color={COLORS.primary} />
              <Text style={styles.statusText}>Opening camera...</Text>
            </View>
          )}

          {errorMsg && (
            <View style={styles.errorBox}>
              <FontAwesome name="camera" size={34} color={COLORS.primary} />
              <Text style={styles.errorTitle}>Camera Unavailable</Text>
              <Text style={styles.errorDesc}>{errorMsg}</Text>
              <View style={styles.errorActions}>
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() => setRetryCount((c) => c + 1)}
                >
                  <Text style={styles.primaryBtnText}>Retry Camera</Text>
                </TouchableOpacity>
                {onFallbackPicker && (
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={() => {
                      handleClose();
                      onFallbackPicker();
                    }}
                  >
                    <Text style={styles.secondaryBtnText}>Capture via Device</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}
        </View>

        {/* Bottom Shutter Bar */}
        <View style={styles.bottomBar}>
          <TouchableOpacity
            style={[styles.shutterOuter, (isStarting || Boolean(errorMsg)) && styles.shutterDisabled]}
            onPress={handleTakePhoto}
            disabled={isStarting || Boolean(errorMsg)}
            activeOpacity={0.8}
          >
            <View style={styles.shutterInner} />
          </TouchableOpacity>
          <Text style={styles.hintText}>Tap to capture photo</Text>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.14)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  stage: {
    flex: 1,
    backgroundColor: '#09090D',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  overlayCenter: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  statusText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  errorBox: {
    padding: 24,
    marginHorizontal: 24,
    borderRadius: 20,
    backgroundColor: 'rgba(24,24,32,0.95)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    gap: 10,
    maxWidth: 380,
  },
  errorTitle: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
  },
  errorDesc: {
    color: '#B5B5C3',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  errorActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 6,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
  },
  primaryBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryBtn: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
  },
  secondaryBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  bottomBar: {
    alignItems: 'center',
    paddingVertical: 20,
    backgroundColor: 'rgba(0,0,0,0.8)',
    gap: 8,
  },
  shutterOuter: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 4,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  shutterDisabled: {
    opacity: 0.4,
  },
  shutterInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#fff',
  },
  hintText: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 12,
  },
});
