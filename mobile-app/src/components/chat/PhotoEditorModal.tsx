import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  TextInput,
  PanResponder,
  Image as RNImage,
  ActivityIndicator,
  KeyboardAvoidingView,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import Svg, { G, Image as SvgImage, Path, Rect, Text as SvgText } from 'react-native-svg';
import { File as ExpoFile, Paths } from 'expo-file-system';
import { COLORS } from '../../theme/colors';

export type EditorTool = 'crop' | 'filter' | 'draw' | 'text' | 'sticker';
export type AspectPreset = 'original' | '1:1' | '4:5' | '3:4' | '16:9';

interface FilterPreset {
  id: string;
  label: string;
  tintColor: string;
  tintOpacity: number;
  webFilter: string;
}

const FILTERS: FilterPreset[] = [
  { id: 'normal', label: 'Normal', tintColor: 'transparent', tintOpacity: 0, webFilter: 'none' },
  {
    id: 'warm',
    label: 'Warm',
    tintColor: '#FF9F1C',
    tintOpacity: 0.16,
    webFilter: 'sepia(0.18) saturate(1.25) brightness(1.04)',
  },
  {
    id: 'cool',
    label: 'Cool',
    tintColor: '#38BDF8',
    tintOpacity: 0.15,
    webFilter: 'saturate(1.08) hue-rotate(8deg) brightness(1.03)',
  },
  {
    id: 'rose',
    label: 'Rose',
    tintColor: '#FF4F8B',
    tintOpacity: 0.16,
    webFilter: 'saturate(1.22) contrast(1.05) brightness(1.02)',
  },
  {
    id: 'vintage',
    label: 'Vintage',
    tintColor: '#B45309',
    tintOpacity: 0.22,
    webFilter: 'sepia(0.42) contrast(1.08) brightness(0.96)',
  },
  {
    id: 'vivid',
    label: 'Vivid',
    tintColor: '#FFFFFF',
    tintOpacity: 0.05,
    webFilter: 'contrast(1.18) saturate(1.38)',
  },
  {
    id: 'moody',
    label: 'Moody',
    tintColor: '#0F172A',
    tintOpacity: 0.26,
    webFilter: 'contrast(1.2) brightness(0.9)',
  },
  {
    id: 'bw',
    label: 'Noir',
    tintColor: '#111827',
    tintOpacity: 0.34,
    webFilter: 'grayscale(1) contrast(1.15)',
  },
];

const ASPECT_PRESETS: { id: AspectPreset; label: string; ratio: number | null }[] = [
  { id: 'original', label: 'Original', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
];

const COLOR_PALETTE = [
  '#FFFFFF',
  '#000000',
  '#FF2D55',
  '#FF9500',
  '#FFCC00',
  '#34C759',
  '#38BDF8',
  '#A855F7',
];

const BRUSH_SIZES = [
  { label: 'Thin', width: 3 },
  { label: 'Med', width: 6 },
  { label: 'Bold', width: 11 },
];

const STICKERS = ['❤️', '🔥', '😂', '😍', '🥰', '✨', '💋', '🎉', '🫶', '💕', '🦋', '🌙'];

interface DrawStroke {
  id: string;
  points: { x: number; y: number }[];
  color: string;
  width: number;
}

interface TextOverlay {
  id: string;
  text: string;
  color: string;
  pillBg: 'dark' | 'light' | 'pink' | 'none';
  x: number;
  y: number;
}

interface StickerOverlay {
  id: string;
  emoji: string;
  x: number;
  y: number;
  size: number;
}

interface PhotoEditorModalProps {
  visible: boolean;
  uri: string;
  mimeType?: string | null;
  fileName?: string | null;
  onCancel: () => void;
  onSave: (result: { uri: string; mimeType: string; fileName: string }) => void;
}

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

const buildSvgPath = (points: { x: number; y: number }[], width: number, height: number) => {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const x = (points[0].x * width).toFixed(1);
    const y = (points[0].y * height).toFixed(1);
    return `M ${x} ${y} L ${(Number(x) + 0.5).toFixed(1)} ${y}`;
  }
  return points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${(pt.x * width).toFixed(1)} ${(pt.y * height).toFixed(1)}`)
    .join(' ');
};

const DraggableOverlayHandle: React.FC<{
  x: number;
  y: number;
  stageW: number;
  stageH: number;
  boxW: number;
  boxH: number;
  selected: boolean;
  onSelect: () => void;
  onMove: (nx: number, ny: number) => void;
  onRemove: () => void;
}> = ({ x, y, stageW, stageH, boxW, boxH, selected, onSelect, onMove, onRemove }) => {
  const startPosRef = useRef({ x, y });
  const latestPosRef = useRef({ x, y });
  latestPosRef.current = { x, y };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          startPosRef.current = latestPosRef.current;
          onSelect();
        },
        onPanResponderMove: (_evt, gesture) => {
          if (stageW <= 0 || stageH <= 0) return;
          const nx = clamp(startPosRef.current.x + gesture.dx / stageW, 0.08, 0.92);
          const ny = clamp(startPosRef.current.y + gesture.dy / stageH, 0.08, 0.92);
          onMove(nx, ny);
        },
      }),
    [stageW, stageH, onSelect, onMove]
  );

  const left = x * stageW - boxW / 2;
  const top = y * stageH - boxH / 2;

  return (
    <View
      {...panResponder.panHandlers}
      style={[
        styles.dragHandle,
        { left, top, width: boxW, height: boxH },
        selected && styles.dragHandleSelected,
      ]}
    >
      {selected && (
        <TouchableOpacity
          style={styles.removeOverlayBtn}
          onPress={onRemove}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <FontAwesome name="times" size={10} color="#fff" />
        </TouchableOpacity>
      )}
    </View>
  );
};

export const PhotoEditorModal: React.FC<PhotoEditorModalProps> = ({
  visible,
  uri,
  mimeType,
  fileName,
  onCancel,
  onSave,
}) => {
  const [activeTool, setActiveTool] = useState<EditorTool>('crop');
  const [rotation, setRotation] = useState<number>(0);
  const [flipH, setFlipH] = useState(false);
  const [aspectPreset, setAspectPreset] = useState<AspectPreset>('original');
  const [filterId, setFilterId] = useState<string>('normal');

  const [strokes, setStrokes] = useState<DrawStroke[]>([]);
  const [activeStroke, setActiveStroke] = useState<DrawStroke | null>(null);
  const [drawColor, setDrawColor] = useState<string>('#FF2D55');
  const [brushSize, setBrushSize] = useState<number>(6);

  const [textItems, setTextItems] = useState<TextOverlay[]>([]);
  const [showTextInput, setShowTextInput] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [draftTextColor, setDraftTextColor] = useState('#FFFFFF');
  const [draftPillBg, setDraftPillBg] = useState<'dark' | 'light' | 'pink' | 'none'>('dark');

  const [stickers, setStickers] = useState<StickerOverlay[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [naturalSize, setNaturalSize] = useState({ width: 1080, height: 1440 });
  const [containerBox, setContainerBox] = useState({ width: 320, height: 420 });
  const [isExporting, setIsExporting] = useState(false);

  const svgRef = useRef<any>(null);
  const stageViewRef = useRef<View>(null);
  const stageOriginRef = useRef<{ x: number; y: number } | null>(null);
  const activeStrokeRef = useRef<DrawStroke | null>(null);

  // Reset state whenever opened for a photo
  const sessionToken = visible ? uri : '';
  const [prevSessionToken, setPrevSessionToken] = useState(sessionToken);
  if (sessionToken !== prevSessionToken) {
    setPrevSessionToken(sessionToken);
    if (visible) {
      setActiveTool('crop');
      setRotation(0);
      setFlipH(false);
      setAspectPreset('original');
      setFilterId('normal');
      setStrokes([]);
      setActiveStroke(null);
      activeStrokeRef.current = null;
      setTextItems([]);
      setStickers([]);
      setSelectedId(null);
      setShowTextInput(false);
      setDraftText('');
      setIsExporting(false);
    }
  }

  useEffect(() => {
    if (!visible || !uri) return;
    if (Platform.OS === 'web') {
      const img = new window.Image();
      img.onload = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
        }
      };
      img.src = uri;
    } else {
      RNImage.getSize(
        uri,
        (width, height) => {
          if (width > 0 && height > 0) {
            setNaturalSize({ width, height });
          }
        },
        () => {}
      );
    }
  }, [visible, uri]);

  const activeFilter = useMemo(
    () => FILTERS.find((f) => f.id === filterId) || FILTERS[0],
    [filterId]
  );

  const { stageW, stageH, drawW, drawH } = useMemo(() => {
    const isSwapped = rotation % 180 !== 0;
    const effW = isSwapped ? naturalSize.height : naturalSize.width;
    const effH = isSwapped ? naturalSize.width : naturalSize.height;
    const presetObj = ASPECT_PRESETS.find((p) => p.id === aspectPreset);
    const targetRatio = presetObj?.ratio ?? effW / Math.max(1, effH);

    const maxW = Math.max(120, containerBox.width - 16);
    const maxH = Math.max(120, containerBox.height - 16);

    let sW = maxW;
    let sH = sW / targetRatio;
    if (sH > maxH) {
      sH = maxH;
      sW = sH * targetRatio;
    }

    const scale = Math.max(sW / Math.max(1, effW), sH / Math.max(1, effH));
    return {
      stageW: Math.round(sW),
      stageH: Math.round(sH),
      drawW: naturalSize.width * scale,
      drawH: naturalSize.height * scale,
    };
  }, [naturalSize, containerBox, rotation, aspectPreset]);

  const getNormalizedPoint = useCallback(
    (evt: any) => {
      const ne = evt?.nativeEvent;
      if (!ne || stageW <= 0 || stageH <= 0) return null;

      let lx = typeof ne.locationX === 'number' ? ne.locationX : undefined;
      let ly = typeof ne.locationY === 'number' ? ne.locationY : undefined;

      if (Platform.OS === 'web' && stageViewRef.current) {
        const node = stageViewRef.current as unknown as HTMLElement;
        if (typeof node?.getBoundingClientRect === 'function') {
          const rect = node.getBoundingClientRect();
          const cx = typeof ne.clientX === 'number' ? ne.clientX : ne.pageX;
          const cy = typeof ne.clientY === 'number' ? ne.clientY : ne.pageY;
          if (typeof cx === 'number' && typeof cy === 'number') {
            lx = cx - rect.left;
            ly = cy - rect.top;
          }
        }
      } else if (stageOriginRef.current && typeof ne.pageX === 'number' && typeof ne.pageY === 'number') {
        lx = ne.pageX - stageOriginRef.current.x;
        ly = ne.pageY - stageOriginRef.current.y;
      }

      if (typeof lx !== 'number' || typeof ly !== 'number') return null;
      return {
        x: clamp(lx / stageW, 0, 1),
        y: clamp(ly / stageH, 0, 1),
      };
    },
    [stageW, stageH]
  );

  const drawPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => activeTool === 'draw',
        onMoveShouldSetPanResponder: () => activeTool === 'draw',
        onPanResponderGrant: (evt) => {
          if (activeTool !== 'draw') return;
          if (Platform.OS !== 'web' && stageViewRef.current?.measureInWindow) {
            stageViewRef.current.measureInWindow((wx, wy) => {
              stageOriginRef.current = { x: wx, y: wy };
            });
          }
          const pt = getNormalizedPoint(evt);
          if (!pt) return;
          const stroke: DrawStroke = {
            id: `stroke_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            points: [pt],
            color: drawColor,
            width: brushSize,
          };
          activeStrokeRef.current = stroke;
          setActiveStroke(stroke);
        },
        onPanResponderMove: (evt) => {
          if (activeTool !== 'draw' || !activeStrokeRef.current) return;
          const pt = getNormalizedPoint(evt);
          if (!pt) return;
          const prevPts = activeStrokeRef.current.points;
          const last = prevPts[prevPts.length - 1];
          if (last && Math.hypot((pt.x - last.x) * stageW, (pt.y - last.y) * stageH) < 2) {
            return;
          }
          const updated: DrawStroke = {
            ...activeStrokeRef.current,
            points: [...prevPts, pt],
          };
          activeStrokeRef.current = updated;
          setActiveStroke(updated);
        },
        onPanResponderRelease: () => {
          if (activeStrokeRef.current) {
            const finished = activeStrokeRef.current;
            activeStrokeRef.current = null;
            setActiveStroke(null);
            setStrokes((prev) => [...prev, finished]);
          }
        },
        onPanResponderTerminate: () => {
          if (activeStrokeRef.current) {
            const finished = activeStrokeRef.current;
            activeStrokeRef.current = null;
            setActiveStroke(null);
            setStrokes((prev) => [...prev, finished]);
          }
        },
      }),
    [activeTool, drawColor, brushSize, stageW, stageH, getNormalizedPoint]
  );

  const hasAnyEdits =
    rotation !== 0 ||
    flipH ||
    aspectPreset !== 'original' ||
    filterId !== 'normal' ||
    strokes.length > 0 ||
    textItems.length > 0 ||
    stickers.length > 0;

  const handleResetAll = useCallback(() => {
    setRotation(0);
    setFlipH(false);
    setAspectPreset('original');
    setFilterId('normal');
    setStrokes([]);
    setActiveStroke(null);
    activeStrokeRef.current = null;
    setTextItems([]);
    setStickers([]);
    setSelectedId(null);
  }, []);

  const handleAddText = useCallback(() => {
    const clean = draftText.trim();
    if (!clean) {
      setShowTextInput(false);
      return;
    }
    const id = `txt_${Date.now()}`;
    setTextItems((prev) => [
      ...prev,
      {
        id,
        text: clean,
        color: draftTextColor,
        pillBg: draftPillBg,
        x: 0.5,
        y: 0.56 + (prev.length % 3) * 0.09,
      },
    ]);
    setSelectedId(id);
    setDraftText('');
    setShowTextInput(false);
  }, [draftText, draftTextColor, draftPillBg]);

  const handleAddSticker = useCallback((emoji: string) => {
    const id = `stk_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    setStickers((prev) => [
      ...prev,
      {
        id,
        emoji,
        x: 0.5,
        y: 0.32 + (prev.length % 3) * 0.11,
        size: 46,
      },
    ]);
    setSelectedId(id);
  }, []);

  const exportOnWeb = useCallback((): Promise<{ uri: string; mimeType: string; fileName: string }> => {
    return new Promise((resolve, reject) => {
      const img = new window.Image();
      if (!uri.startsWith('data:') && !uri.startsWith('blob:')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        try {
          const isSwapped = rotation % 180 !== 0;
          const effW = isSwapped ? img.naturalHeight : img.naturalWidth;
          const effH = isSwapped ? img.naturalWidth : img.naturalHeight;
          const presetObj = ASPECT_PRESETS.find((p) => p.id === aspectPreset);
          const targetRatio = presetObj?.ratio ?? effW / Math.max(1, effH);

          // Target 720px..1440px resolution while matching stage aspect ratio
          const minDim = 720;
          const maxDim = 1440;
          let outW = effW;
          let outH = Math.round(outW / targetRatio);
          if (outH > effH) {
            outH = effH;
            outW = Math.round(outH * targetRatio);
          }
          if (Math.max(outW, outH) < minDim) {
            if (outW >= outH) {
              outH = Math.round((outH * minDim) / Math.max(1, outW));
              outW = minDim;
            } else {
              outW = Math.round((outW * minDim) / Math.max(1, outH));
              outH = minDim;
            }
          } else if (Math.max(outW, outH) > maxDim) {
            if (outW >= outH) {
              outH = Math.round((outH * maxDim) / outW);
              outW = maxDim;
            } else {
              outW = Math.round((outW * maxDim) / outH);
              outH = maxDim;
            }
          }
          outW = Math.max(1, outW);
          outH = Math.max(1, outH);

          const canvas = document.createElement('canvas');
          canvas.width = outW;
          canvas.height = outH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas context unavailable'));
            return;
          }

          const scale = Math.max(outW / Math.max(1, effW), outH / Math.max(1, effH));
          const cDrawW = img.naturalWidth * scale;
          const cDrawH = img.naturalHeight * scale;

          ctx.save();
          if (activeFilter.webFilter !== 'none') {
            ctx.filter = activeFilter.webFilter;
          }
          ctx.translate(outW / 2, outH / 2);
          ctx.rotate((rotation * Math.PI) / 180);
          ctx.scale(flipH ? -1 : 1, 1);
          ctx.drawImage(img, -cDrawW / 2, -cDrawH / 2, cDrawW, cDrawH);
          ctx.restore();

          if (activeFilter.tintOpacity > 0 && activeFilter.tintColor !== 'transparent') {
            ctx.save();
            ctx.globalAlpha = activeFilter.tintOpacity;
            ctx.fillStyle = activeFilter.tintColor;
            ctx.fillRect(0, 0, outW, outH);
            ctx.restore();
          }

          const strokeScale = outW / Math.max(1, stageW);
          strokes.forEach((stroke) => {
            if (stroke.points.length === 0) return;
            ctx.save();
            ctx.strokeStyle = stroke.color;
            ctx.lineWidth = stroke.width * strokeScale;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            stroke.points.forEach((pt, idx) => {
              const px = pt.x * outW;
              const py = pt.y * outH;
              if (idx === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            });
            if (stroke.points.length === 1) {
              ctx.lineTo(stroke.points[0].x * outW + 0.5, stroke.points[0].y * outH);
            }
            ctx.stroke();
            ctx.restore();
          });

          const uiScale = outW / Math.max(1, stageW);
          textItems.forEach((item) => {
            const fontSize = Math.round(22 * uiScale);
            ctx.save();
            ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const cx = item.x * outW;
            const cy = item.y * outH;
            const metrics = ctx.measureText(item.text);
            const padX = 14 * uiScale;
            const padY = 8 * uiScale;
            const pillW = metrics.width + padX * 2;
            const pillH = fontSize + padY * 2;

            if (item.pillBg !== 'none') {
              ctx.fillStyle =
                item.pillBg === 'dark'
                  ? 'rgba(0,0,0,0.68)'
                  : item.pillBg === 'light'
                    ? 'rgba(255,255,255,0.9)'
                    : 'rgba(255,45,85,0.88)';
              const rx = cx - pillW / 2;
              const ry = cy - pillH / 2;
              const r = 10 * uiScale;
              ctx.beginPath();
              ctx.moveTo(rx + r, ry);
              ctx.lineTo(rx + pillW - r, ry);
              ctx.quadraticCurveTo(rx + pillW, ry, rx + pillW, ry + r);
              ctx.lineTo(rx + pillW, ry + pillH - r);
              ctx.quadraticCurveTo(rx + pillW, ry + pillH, rx + pillW - r, ry + pillH);
              ctx.lineTo(rx + r, ry + pillH);
              ctx.quadraticCurveTo(rx, ry + pillH, rx, ry + pillH - r);
              ctx.lineTo(rx, ry + r);
              ctx.quadraticCurveTo(rx, ry, rx + r, ry);
              ctx.closePath();
              ctx.fill();
            }

            ctx.fillStyle = item.color;
            ctx.fillText(item.text, cx, cy);
            ctx.restore();
          });

          stickers.forEach((stk) => {
            const fontSize = Math.round(stk.size * uiScale);
            ctx.save();
            ctx.font = `${fontSize}px system-ui, Apple Color Emoji, Segoe UI Emoji, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(stk.emoji, stk.x * outW, stk.y * outH);
            ctx.restore();
          });

          const outDataUrl = canvas.toDataURL('image/jpeg', 0.92);
          resolve({
            uri: outDataUrl,
            mimeType: 'image/jpeg',
            fileName: `edited_${Date.now()}.jpg`,
          });
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error('Failed to load image for export'));
      img.src = uri;
    });
  }, [uri, rotation, flipH, aspectPreset, activeFilter, strokes, textItems, stickers, stageW]);

  const exportOnNative = useCallback((): Promise<{ uri: string; mimeType: string; fileName: string }> => {
    return new Promise((resolve, reject) => {
      if (!svgRef.current || typeof svgRef.current.toDataURL !== 'function') {
        reject(new Error('SVG editor surface unavailable'));
        return;
      }
      svgRef.current.toDataURL((base64: string) => {
        try {
          if (!base64) {
            reject(new Error('Empty image export'));
            return;
          }
          const outName = `edited_${Date.now()}.png`;
          const file = new ExpoFile(Paths.cache, outName);
          file.write(base64, { encoding: 'base64' });
          resolve({
            uri: file.uri,
            mimeType: 'image/png',
            fileName: outName,
          });
        } catch (err) {
          reject(err);
        }
      });
    });
  }, []);

  const handleDone = useCallback(async () => {
    if (isExporting) return;
    if (!hasAnyEdits) {
      onSave({
        uri,
        mimeType: mimeType || 'image/jpeg',
        fileName: fileName || `photo_${Date.now()}.jpg`,
      });
      return;
    }

    setSelectedId(null);
    setIsExporting(true);
    try {
      const exported = Platform.OS === 'web' ? await exportOnWeb() : await exportOnNative();
      onSave(exported);
    } catch (err) {
      console.error('Photo editor export failed:', err);
      // Graceful fallback to original photo if export fails
      onSave({
        uri,
        mimeType: mimeType || 'image/jpeg',
        fileName: fileName || `photo_${Date.now()}.jpg`,
      });
    } finally {
      setIsExporting(false);
    }
  }, [isExporting, hasAnyEdits, onSave, uri, mimeType, fileName, exportOnWeb, exportOnNative]);

  if (!visible || !uri) return null;

  const allStrokes = activeStroke ? [...strokes, activeStroke] : strokes;

  const renderPillBgColor = (pillBg: TextOverlay['pillBg']) => {
    if (pillBg === 'dark') return 'rgba(0,0,0,0.68)';
    if (pillBg === 'light') return 'rgba(255,255,255,0.9)';
    if (pillBg === 'pink') return 'rgba(255,45,85,0.88)';
    return 'transparent';
  };

  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="slide"
      onRequestClose={onCancel}
      statusBarTranslucent
    >
      <SafeAreaView style={styles.container}>
        {/* Top Action Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onCancel} style={styles.topIconBtn} disabled={isExporting}>
            <FontAwesome name="times" size={19} color="#fff" />
          </TouchableOpacity>

          <Text style={styles.topTitle}>Edit Photo</Text>

          <View style={styles.topRightRow}>
            {hasAnyEdits && (
              <TouchableOpacity
                onPress={handleResetAll}
                style={styles.resetPill}
                disabled={isExporting}
              >
                <Text style={styles.resetText}>Reset</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={handleDone}
              style={[styles.donePill, isExporting && styles.disabledBtn]}
              disabled={isExporting}
            >
              {isExporting ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.doneText}>Done</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Interactive Photo Stage */}
        <View
          style={styles.stageWrap}
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout;
            if (width > 0 && height > 0) {
              setContainerBox({ width, height });
            }
          }}
        >
          <View
            ref={stageViewRef}
            style={[styles.stageCanvas, { width: stageW, height: stageH }]}
            {...(activeTool === 'draw' ? drawPanResponder.panHandlers : {})}
          >
            {Platform.OS === 'web' ? (
              <>
                <View style={StyleSheet.absoluteFill} pointerEvents="none">
                  {React.createElement('img', {
                    src: uri,
                    alt: 'Editing photo',
                    draggable: false,
                    style: {
                      position: 'absolute',
                      left: '50%',
                      top: '50%',
                      width: `${drawW}px`,
                      height: `${drawH}px`,
                      maxWidth: 'none',
                      maxHeight: 'none',
                      transform: `translate(-50%, -50%) rotate(${rotation}deg) scaleX(${flipH ? -1 : 1})`,
                      filter: activeFilter.webFilter,
                      userSelect: 'none',
                      pointerEvents: 'none',
                    },
                  })}
                </View>

                {activeFilter.tintOpacity > 0 && (
                  <View
                    pointerEvents="none"
                    style={[
                      StyleSheet.absoluteFill,
                      {
                        backgroundColor: activeFilter.tintColor,
                        opacity: activeFilter.tintOpacity,
                      },
                    ]}
                  />
                )}

                <Svg
                  width={stageW}
                  height={stageH}
                  viewBox={`0 0 ${stageW} ${stageH}`}
                  style={StyleSheet.absoluteFill}
                  pointerEvents="none"
                >
                  {allStrokes.map((stroke) => (
                    <Path
                      key={stroke.id}
                      d={buildSvgPath(stroke.points, stageW, stageH)}
                      stroke={stroke.color}
                      strokeWidth={stroke.width}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      fill="none"
                    />
                  ))}
                  {textItems.map((item) => {
                    const cx = item.x * stageW;
                    const cy = item.y * stageH;
                    const approxW = Math.max(64, item.text.length * 13 + 28);
                    const pillH = 38;
                    return (
                      <G key={item.id}>
                        {item.pillBg !== 'none' && (
                          <Rect
                            x={cx - approxW / 2}
                            y={cy - pillH / 2}
                            width={approxW}
                            height={pillH}
                            rx={10}
                            fill={renderPillBgColor(item.pillBg)}
                          />
                        )}
                        <SvgText
                          x={cx}
                          y={cy + 7}
                          fill={item.color}
                          fontSize={22}
                          fontWeight="bold"
                          textAnchor="middle"
                        >
                          {item.text}
                        </SvgText>
                      </G>
                    );
                  })}
                  {stickers.map((stk) => (
                    <SvgText
                      key={stk.id}
                      x={stk.x * stageW}
                      y={stk.y * stageH + stk.size * 0.34}
                      fontSize={stk.size}
                      textAnchor="middle"
                    >
                      {stk.emoji}
                    </SvgText>
                  ))}
                </Svg>
              </>
            ) : (
              <Svg
                ref={svgRef}
                width={stageW}
                height={stageH}
                viewBox={`0 0 ${stageW} ${stageH}`}
              >
                <G
                  transform={`translate(${stageW / 2}, ${stageH / 2}) rotate(${rotation}) scale(${flipH ? -1 : 1}, 1)`}
                >
                  <SvgImage
                    x={-drawW / 2}
                    y={-drawH / 2}
                    width={drawW}
                    height={drawH}
                    href={{ uri }}
                    preserveAspectRatio="xMidYMid slice"
                  />
                </G>

                {activeFilter.tintOpacity > 0 && (
                  <Rect
                    x={0}
                    y={0}
                    width={stageW}
                    height={stageH}
                    fill={activeFilter.tintColor}
                    opacity={activeFilter.tintOpacity}
                  />
                )}

                {allStrokes.map((stroke) => (
                  <Path
                    key={stroke.id}
                    d={buildSvgPath(stroke.points, stageW, stageH)}
                    stroke={stroke.color}
                    strokeWidth={stroke.width}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                ))}

                {textItems.map((item) => {
                  const cx = item.x * stageW;
                  const cy = item.y * stageH;
                  const approxW = Math.max(64, item.text.length * 13 + 28);
                  const pillH = 38;
                  return (
                    <G key={item.id}>
                      {item.pillBg !== 'none' && (
                        <Rect
                          x={cx - approxW / 2}
                          y={cy - pillH / 2}
                          width={approxW}
                          height={pillH}
                          rx={10}
                          fill={renderPillBgColor(item.pillBg)}
                        />
                      )}
                      <SvgText
                        x={cx}
                        y={cy + 7}
                        fill={item.color}
                        fontSize={22}
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        {item.text}
                      </SvgText>
                    </G>
                  );
                })}

                {stickers.map((stk) => (
                  <SvgText
                    key={stk.id}
                    x={stk.x * stageW}
                    y={stk.y * stageH + stk.size * 0.34}
                    fontSize={stk.size}
                    textAnchor="middle"
                  >
                    {stk.emoji}
                  </SvgText>
                ))}
              </Svg>
            )}

            {/* Draggable UI handles for Text & Stickers (not active while drawing) */}
            {activeTool !== 'draw' &&
              textItems.map((item) => (
                <DraggableOverlayHandle
                  key={`h_${item.id}`}
                  x={item.x}
                  y={item.y}
                  stageW={stageW}
                  stageH={stageH}
                  boxW={Math.max(80, item.text.length * 13 + 32)}
                  boxH={44}
                  selected={selectedId === item.id}
                  onSelect={() => setSelectedId(item.id)}
                  onMove={(nx, ny) =>
                    setTextItems((prev) =>
                      prev.map((t) => (t.id === item.id ? { ...t, x: nx, y: ny } : t))
                    )
                  }
                  onRemove={() => {
                    setTextItems((prev) => prev.filter((t) => t.id !== item.id));
                    setSelectedId(null);
                  }}
                />
              ))}

            {activeTool !== 'draw' &&
              stickers.map((stk) => (
                <DraggableOverlayHandle
                  key={`h_${stk.id}`}
                  x={stk.x}
                  y={stk.y}
                  stageW={stageW}
                  stageH={stageH}
                  boxW={56}
                  boxH={56}
                  selected={selectedId === stk.id}
                  onSelect={() => setSelectedId(stk.id)}
                  onMove={(nx, ny) =>
                    setStickers((prev) =>
                      prev.map((s) => (s.id === stk.id ? { ...s, x: nx, y: ny } : s))
                    )
                  }
                  onRemove={() => {
                    setStickers((prev) => prev.filter((s) => s.id !== stk.id));
                    setSelectedId(null);
                  }}
                />
              ))}
          </View>
        </View>

        {/* Sub-Toolbar Controls for Active Tool */}
        <View style={styles.controlsArea}>
          {activeTool === 'crop' && (
            <View style={styles.toolPanel}>
              <View style={styles.actionChipsRow}>
                <TouchableOpacity
                  style={styles.actionChip}
                  onPress={() => setRotation((r) => (r + 90) % 360)}
                >
                  <FontAwesome name="rotate-right" size={14} color="#fff" />
                  <Text style={styles.actionChipText}>Rotate 90°</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionChip, flipH && styles.actionChipActive]}
                  onPress={() => setFlipH((f) => !f)}
                >
                  <FontAwesome name="exchange" size={14} color="#fff" />
                  <Text style={styles.actionChipText}>Flip</Text>
                </TouchableOpacity>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hList}>
                {ASPECT_PRESETS.map((preset) => {
                  const active = aspectPreset === preset.id;
                  return (
                    <TouchableOpacity
                      key={preset.id}
                      style={[styles.aspectChip, active && styles.aspectChipActive]}
                      onPress={() => setAspectPreset(preset.id)}
                    >
                      <Text style={[styles.aspectText, active && styles.aspectTextActive]}>
                        {preset.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {activeTool === 'filter' && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hList}>
              {FILTERS.map((preset) => {
                const active = filterId === preset.id;
                return (
                  <TouchableOpacity
                    key={preset.id}
                    style={[styles.filterPill, active && styles.filterPillActive]}
                    onPress={() => setFilterId(preset.id)}
                  >
                    <View
                      style={[
                        styles.filterSwatch,
                        {
                          backgroundColor:
                            preset.tintColor === 'transparent' ? '#2A2A35' : preset.tintColor,
                        },
                      ]}
                    />
                    <Text style={[styles.filterLabel, active && styles.filterLabelActive]}>
                      {preset.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {activeTool === 'draw' && (
            <View style={styles.toolPanel}>
              <View style={styles.drawRow}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.colorRow}>
                  {COLOR_PALETTE.map((c) => (
                    <TouchableOpacity
                      key={c}
                      style={[
                        styles.colorDot,
                        { backgroundColor: c },
                        drawColor === c && styles.colorDotActive,
                      ]}
                      onPress={() => setDrawColor(c)}
                    />
                  ))}
                </ScrollView>
                <TouchableOpacity
                  style={styles.miniActionBtn}
                  onPress={() => setStrokes((prev) => prev.slice(0, -1))}
                  disabled={strokes.length === 0}
                >
                  <FontAwesome name="undo" size={14} color={strokes.length ? '#fff' : '#555'} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.miniActionBtn}
                  onPress={() => setStrokes([])}
                  disabled={strokes.length === 0}
                >
                  <FontAwesome name="trash" size={14} color={strokes.length ? '#FF4D6D' : '#555'} />
                </TouchableOpacity>
              </View>
              <View style={styles.brushRow}>
                {BRUSH_SIZES.map((b) => (
                  <TouchableOpacity
                    key={b.label}
                    style={[styles.aspectChip, brushSize === b.width && styles.aspectChipActive]}
                    onPress={() => setBrushSize(b.width)}
                  >
                    <Text style={[styles.aspectText, brushSize === b.width && styles.aspectTextActive]}>
                      {b.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {activeTool === 'text' && (
            <View style={styles.textToolRow}>
              <TouchableOpacity
                style={styles.addTextBtn}
                onPress={() => setShowTextInput(true)}
              >
                <FontAwesome name="font" size={14} color="#fff" />
                <Text style={styles.addTextBtnLabel}>Add Text</Text>
              </TouchableOpacity>
              <Text style={styles.helperHint}>Drag text on photo to reposition</Text>
            </View>
          )}

          {activeTool === 'sticker' && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hList}>
              {STICKERS.map((emoji) => (
                <TouchableOpacity
                  key={emoji}
                  style={styles.stickerBtn}
                  onPress={() => handleAddSticker(emoji)}
                >
                  <Text style={styles.stickerEmoji}>{emoji}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}

          {/* Primary Bottom Tool Tabs */}
          <View style={styles.toolTabs}>
            {(
              [
                { key: 'crop', icon: 'crop', label: 'Crop' },
                { key: 'filter', icon: 'magic', label: 'Filter' },
                { key: 'draw', icon: 'pencil', label: 'Draw' },
                { key: 'text', icon: 'font', label: 'Text' },
                { key: 'sticker', icon: 'smile-o', label: 'Sticker' },
              ] as const
            ).map((tab) => {
              const active = activeTool === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[styles.toolTab, active && styles.toolTabActive]}
                  onPress={() => {
                    setActiveTool(tab.key);
                    if (tab.key === 'text' && textItems.length === 0) {
                      setShowTextInput(true);
                    }
                  }}
                >
                  <FontAwesome
                    name={tab.icon}
                    size={16}
                    color={active ? COLORS.primary : '#B5B5C3'}
                  />
                  <Text style={[styles.toolTabLabel, active && styles.toolTabLabelActive]}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Add Text Overlay Prompt */}
        {showTextInput && (
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.textPromptOverlay}
          >
            <View style={styles.textPromptCard}>
              <Text style={styles.textPromptTitle}>Add Text</Text>
              <TextInput
                style={styles.textPromptInput}
                placeholder="Type something..."
                placeholderTextColor="#777"
                value={draftText}
                onChangeText={setDraftText}
                autoFocus
                maxLength={60}
              />
              <View style={styles.colorRow}>
                {COLOR_PALETTE.map((c) => (
                  <TouchableOpacity
                    key={c}
                    style={[
                      styles.colorDot,
                      { backgroundColor: c },
                      draftTextColor === c && styles.colorDotActive,
                    ]}
                    onPress={() => setDraftTextColor(c)}
                  />
                ))}
              </View>
              <View style={styles.pillStyleRow}>
                {(['dark', 'light', 'pink', 'none'] as const).map((styleOpt) => (
                  <TouchableOpacity
                    key={styleOpt}
                    style={[
                      styles.aspectChip,
                      draftPillBg === styleOpt && styles.aspectChipActive,
                    ]}
                    onPress={() => setDraftPillBg(styleOpt)}
                  >
                    <Text
                      style={[
                        styles.aspectText,
                        draftPillBg === styleOpt && styles.aspectTextActive,
                      ]}
                    >
                      {styleOpt === 'none' ? 'Plain' : styleOpt.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.textPromptActions}>
                <TouchableOpacity
                  style={styles.promptCancelBtn}
                  onPress={() => {
                    setDraftText('');
                    setShowTextInput(false);
                  }}
                >
                  <Text style={styles.promptCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.promptApplyBtn} onPress={handleAddText}>
                  <Text style={styles.promptApplyText}>Place Text</Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        )}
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
    paddingHorizontal: 14,
    paddingVertical: 12,
    paddingTop: Platform.OS === 'android' ? 34 : 12,
    backgroundColor: 'rgba(12, 12, 16, 0.92)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  topIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  topTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  topRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  resetPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  resetText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  donePill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    minWidth: 64,
    alignItems: 'center',
  },
  disabledBtn: {
    opacity: 0.55,
  },
  doneText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  stageWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#050508',
    overflow: 'hidden',
  },
  stageCanvas: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#000',
    borderRadius: 8,
  },
  dragHandle: {
    position: 'absolute',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dragHandleSelected: {
    borderWidth: 1.5,
    borderColor: '#FF4F8B',
    borderStyle: 'dashed',
  },
  removeOverlayBtn: {
    position: 'absolute',
    top: -9,
    right: -9,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FF2D55',
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlsArea: {
    backgroundColor: 'rgba(12, 12, 16, 0.96)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 20 : 12,
    gap: 10,
  },
  toolPanel: {
    gap: 8,
  },
  actionChipsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
  },
  actionChipActive: {
    backgroundColor: 'rgba(255, 79, 139, 0.28)',
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  actionChipText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  hList: {
    paddingHorizontal: 14,
    gap: 8,
    alignItems: 'center',
  },
  aspectChip: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  aspectChipActive: {
    backgroundColor: 'rgba(255, 79, 139, 0.25)',
    borderColor: COLORS.primary,
  },
  aspectText: {
    color: '#B5B5C3',
    fontSize: 12,
    fontWeight: '600',
  },
  aspectTextActive: {
    color: '#fff',
  },
  filterPill: {
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 5,
    minWidth: 62,
  },
  filterPillActive: {
    borderColor: COLORS.primary,
    backgroundColor: 'rgba(255, 79, 139, 0.16)',
  },
  filterSwatch: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  filterLabel: {
    color: '#B5B5C3',
    fontSize: 11,
    fontWeight: '600',
  },
  filterLabelActive: {
    color: '#fff',
  },
  drawRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 8,
  },
  colorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  colorDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  colorDotActive: {
    borderColor: '#fff',
    transform: [{ scale: 1.15 }],
  },
  miniActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  brushRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  textToolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  addTextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
  },
  addTextBtnLabel: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  helperHint: {
    color: '#8E8E9E',
    fontSize: 12,
  },
  stickerBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stickerEmoji: {
    fontSize: 24,
  },
  toolTabs: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
    paddingTop: 4,
  },
  toolTab: {
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    gap: 3,
  },
  toolTabActive: {
    backgroundColor: 'rgba(255, 79, 139, 0.14)',
  },
  toolTabLabel: {
    color: '#8E8E9E',
    fontSize: 11,
    fontWeight: '600',
  },
  toolTabLabelActive: {
    color: COLORS.primary,
  },
  textPromptOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  textPromptCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#17171F',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    gap: 12,
  },
  textPromptTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  textPromptInput: {
    backgroundColor: '#0E0E14',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: '#fff',
    fontSize: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  pillStyleRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  textPromptActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  promptCancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  promptCancelText: {
    color: '#ccc',
    fontSize: 13,
    fontWeight: '600',
  },
  promptApplyBtn: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
  },
  promptApplyText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
});
