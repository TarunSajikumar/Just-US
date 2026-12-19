import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  PanResponder,
  Platform,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import Svg, { Path, Rect } from 'react-native-svg';
import {
  DrawingStroke,
  buildDrawingSvgPath,
  clamp01,
} from './gameTypes';

const CANVAS_BG = '#FFFFFF';
const VIEWBOX_SIZE = 1000;
const STROKE_SCALE = VIEWBOX_SIZE / 280;

const INK_COLORS = [
  '#1A1A2E',
  '#FF2D55',
  '#FF9500',
  '#FACC15',
  '#22C55E',
  '#38BDF8',
  '#6366F1',
  '#A855F7',
  '#92400E',
];

const BRUSH_WIDTHS = [
  { id: 'thin', label: 'Thin', width: 3 },
  { id: 'med', label: 'Med', width: 6 },
  { id: 'bold', label: 'Bold', width: 11 },
];

interface DrawingPreviewProps {
  strokes: DrawingStroke[];
  size?: number;
  backgroundColor?: string;
  emptyLabel?: string;
  borderColor?: string;
}

export const DrawingPreview: React.FC<DrawingPreviewProps> = ({
  strokes,
  size = 140,
  backgroundColor = CANVAS_BG,
  emptyLabel = 'No strokes',
  borderColor = 'rgba(255,255,255,0.14)',
}) => {
  const safeStrokes = Array.isArray(strokes) ? strokes : [];

  return (
    <View
      style={[
        styles.previewBox,
        {
          width: size,
          height: size,
          backgroundColor,
          borderColor,
        },
      ]}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
      >
        <Rect x={0} y={0} width={VIEWBOX_SIZE} height={VIEWBOX_SIZE} fill={backgroundColor} />
        {safeStrokes.map((stroke) => {
          const d = buildDrawingSvgPath(stroke.points, VIEWBOX_SIZE);
          if (!d) return null;
          return (
            <Path
              key={stroke.id}
              d={d}
              stroke={stroke.color || '#1A1A2E'}
              strokeWidth={(stroke.width || 6) * STROKE_SCALE}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          );
        })}
      </Svg>
      {safeStrokes.length === 0 && (
        <View style={styles.emptyPreviewOverlay} pointerEvents="none">
          <Text style={styles.emptyPreviewText}>{emptyLabel}</Text>
        </View>
      )}
    </View>
  );
};

interface DrawingCanvasProps {
  strokes: DrawingStroke[];
  onChangeStrokes: (next: DrawingStroke[]) => void;
  onDrawingActiveChange?: (isActive: boolean) => void;
  canvasSize?: number;
  placeholderHint?: string;
}

export const DrawingCanvas: React.FC<DrawingCanvasProps> = ({
  strokes,
  onChangeStrokes,
  onDrawingActiveChange,
  canvasSize = 280,
  placeholderHint = 'Draw here with your finger or mouse',
}) => {
  const [selectedColor, setSelectedColor] = useState<string>('#1A1A2E');
  const [brushWidth, setBrushWidth] = useState<number>(6);
  const [isEraser, setIsEraser] = useState(false);
  const [activeStroke, setActiveStroke] = useState<DrawingStroke | null>(null);

  const stageRef = useRef<View>(null);
  const stageOriginRef = useRef<{ x: number; y: number } | null>(null);
  const activeStrokeRef = useRef<DrawingStroke | null>(null);
  const strokesRef = useRef<DrawingStroke[]>(strokes);
  strokesRef.current = strokes;

  const getNormalizedPoint = useCallback(
    (evt: any) => {
      const ne = evt?.nativeEvent;
      if (!ne || canvasSize <= 0) return null;

      let lx = typeof ne.locationX === 'number' ? ne.locationX : undefined;
      let ly = typeof ne.locationY === 'number' ? ne.locationY : undefined;

      if (Platform.OS === 'web' && stageRef.current) {
        const node = stageRef.current as unknown as HTMLElement;
        if (typeof node?.getBoundingClientRect === 'function') {
          const rect = node.getBoundingClientRect();
          const touch = ne.touches?.[0] || ne.changedTouches?.[0];
          const cx =
            typeof ne.clientX === 'number'
              ? ne.clientX
              : typeof touch?.clientX === 'number'
                ? touch.clientX
                : ne.pageX;
          const cy =
            typeof ne.clientY === 'number'
              ? ne.clientY
              : typeof touch?.clientY === 'number'
                ? touch.clientY
                : ne.pageY;
          if (typeof cx === 'number' && typeof cy === 'number') {
            lx = cx - rect.left;
            ly = cy - rect.top;
          }
        }
      } else if (
        stageOriginRef.current &&
        typeof ne.pageX === 'number' &&
        typeof ne.pageY === 'number'
      ) {
        lx = ne.pageX - stageOriginRef.current.x;
        ly = ne.pageY - stageOriginRef.current.y;
      }

      if (typeof lx !== 'number' || typeof ly !== 'number') return null;
      return {
        x: Math.round(clamp01(lx / canvasSize) * 1000) / 1000,
        y: Math.round(clamp01(ly / canvasSize) * 1000) / 1000,
      };
    },
    [canvasSize]
  );

  const finishStroke = useCallback(() => {
    onDrawingActiveChange?.(false);
    if (activeStrokeRef.current) {
      const done = activeStrokeRef.current;
      activeStrokeRef.current = null;
      setActiveStroke(null);
      onChangeStrokes([...strokesRef.current, done]);
    }
  }, [onChangeStrokes, onDrawingActiveChange]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => true,
        onMoveShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponderCapture: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt) => {
          onDrawingActiveChange?.(true);
          if (Platform.OS !== 'web' && stageRef.current?.measureInWindow) {
            stageRef.current.measureInWindow((wx, wy) => {
              stageOriginRef.current = { x: wx, y: wy };
            });
          }
          const pt = getNormalizedPoint(evt);
          if (!pt) return;
          const stroke: DrawingStroke = {
            id: `s_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            points: [pt],
            color: isEraser ? CANVAS_BG : selectedColor,
            width: isEraser ? Math.max(14, brushWidth * 2.2) : brushWidth,
          };
          activeStrokeRef.current = stroke;
          setActiveStroke(stroke);
        },
        onPanResponderMove: (evt) => {
          if (!activeStrokeRef.current) return;
          const pt = getNormalizedPoint(evt);
          if (!pt) return;
          const prevPts = activeStrokeRef.current.points;
          const last = prevPts[prevPts.length - 1];
          if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 0.006) {
            return;
          }
          const updated: DrawingStroke = {
            ...activeStrokeRef.current,
            points: [...prevPts, pt],
          };
          activeStrokeRef.current = updated;
          setActiveStroke(updated);
        },
        onPanResponderRelease: finishStroke,
        onPanResponderTerminate: finishStroke,
      }),
    [selectedColor, brushWidth, isEraser, getNormalizedPoint, finishStroke, onDrawingActiveChange]
  );

  const allStrokes = activeStroke ? [...strokes, activeStroke] : strokes;

  const handleUndo = () => {
    if (strokes.length === 0) return;
    onChangeStrokes(strokes.slice(0, -1));
  };

  const handleClear = () => {
    activeStrokeRef.current = null;
    setActiveStroke(null);
    onChangeStrokes([]);
  };

  return (
    <View style={styles.wrapper}>
      {/* Sketchpad Stage */}
      <View
        ref={stageRef}
        {...panResponder.panHandlers}
        style={[
          styles.stage,
          { width: canvasSize, height: canvasSize },
          Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none', cursor: 'crosshair' } as any) : null,
        ]}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
        >
          <Rect x={0} y={0} width={VIEWBOX_SIZE} height={VIEWBOX_SIZE} fill={CANVAS_BG} />
          {allStrokes.map((stroke) => {
            const d = buildDrawingSvgPath(stroke.points, VIEWBOX_SIZE);
            if (!d) return null;
            return (
              <Path
                key={stroke.id}
                d={d}
                stroke={stroke.color}
                strokeWidth={stroke.width * STROKE_SCALE}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            );
          })}
        </Svg>

        {allStrokes.length === 0 && (
          <View style={styles.canvasPlaceholder} pointerEvents="none">
            <FontAwesome name="paint-brush" size={22} color="#CBD5E1" />
            <Text style={styles.canvasPlaceholderText}>{placeholderHint}</Text>
          </View>
        )}
      </View>

      {/* Color Swatches */}
      <View style={styles.paletteRow}>
        {INK_COLORS.map((color) => {
          const active = !isEraser && selectedColor === color;
          return (
            <TouchableOpacity
              key={color}
              onPress={() => {
                setIsEraser(false);
                setSelectedColor(color);
              }}
              style={[
                styles.colorDot,
                { backgroundColor: color },
                active && styles.colorDotActive,
              ]}
              activeOpacity={0.8}
            />
          );
        })}
        <TouchableOpacity
          onPress={() => setIsEraser((prev) => !prev)}
          style={[styles.eraserBtn, isEraser && styles.eraserBtnActive]}
          activeOpacity={0.8}
        >
          <FontAwesome name="eraser" size={14} color={isEraser ? '#fff' : '#ccc'} />
        </TouchableOpacity>
      </View>

      {/* Brush Size & Undo/Clear Row */}
      <View style={styles.toolbarRow}>
        <View style={styles.brushGroup}>
          {BRUSH_WIDTHS.map((b) => {
            const active = brushWidth === b.width;
            return (
              <TouchableOpacity
                key={b.id}
                onPress={() => setBrushWidth(b.width)}
                style={[styles.toolChip, active && styles.toolChipActive]}
              >
                <View
                  style={[
                    styles.brushPreviewDot,
                    {
                      width: b.width + 3,
                      height: b.width + 3,
                      borderRadius: (b.width + 3) / 2,
                      backgroundColor: active ? '#fff' : '#aaa',
                    },
                  ]}
                />
                <Text style={[styles.toolChipText, active && styles.toolChipTextActive]}>
                  {b.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.actionGroup}>
          <TouchableOpacity
            onPress={handleUndo}
            disabled={strokes.length === 0}
            style={[styles.toolActionBtn, strokes.length === 0 && styles.toolActionDisabled]}
          >
            <FontAwesome name="undo" size={13} color="#fff" />
            <Text style={styles.toolActionText}>Undo</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleClear}
            disabled={strokes.length === 0}
            style={[styles.toolActionBtn, strokes.length === 0 && styles.toolActionDisabled]}
          >
            <FontAwesome name="trash" size={13} color="#FF7296" />
            <Text style={[styles.toolActionText, { color: '#FF7296' }]}>Clear</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
  },
  stage: {
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#333344',
    backgroundColor: CANVAS_BG,
    position: 'relative',
  },
  canvasPlaceholder: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
  },
  canvasPlaceholderText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  previewBox: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1.5,
    position: 'relative',
  },
  emptyPreviewOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyPreviewText: {
    color: '#94A3B8',
    fontSize: 11,
  },
  paletteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  colorDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  colorDotActive: {
    borderColor: '#FFFFFF',
    transform: [{ scale: 1.18 }],
  },
  eraserBtn: {
    width: 30,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#1E1E2B',
    borderWidth: 1,
    borderColor: '#38384A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  eraserBtnActive: {
    backgroundColor: '#FF2D55',
    borderColor: '#FF2D55',
  },
  toolbarRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  brushGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toolChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#181824',
    borderWidth: 1,
    borderColor: '#2E2E3E',
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  toolChipActive: {
    backgroundColor: 'rgba(255, 45, 85, 0.25)',
    borderColor: '#FF2D55',
  },
  brushPreviewDot: {
    backgroundColor: '#aaa',
  },
  toolChipText: {
    color: '#aaa',
    fontSize: 11,
    fontWeight: '600',
  },
  toolChipTextActive: {
    color: '#fff',
  },
  actionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toolActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#181824',
    borderWidth: 1,
    borderColor: '#2E2E3E',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  toolActionDisabled: {
    opacity: 0.4,
  },
  toolActionText: {
    color: '#ddd',
    fontSize: 11,
    fontWeight: '600',
  },
});
