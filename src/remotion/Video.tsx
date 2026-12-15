import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { CaptionCue, LayerSpec, ProjectSpec, ShotSpec, SubtitleStyleSpec } from '../types/project';
import { DEFAULT_SUBTITLE_STYLE } from '../lib/subtitlePresets';
import { SpatialScene } from './SpatialScene';

const GOOGLE_FONTS_CSS = "https://fonts.googleapis.com/css2?family=Anton&family=Bangers&family=Bebas+Neue&family=Cinzel:wght@700;800&family=Inter:wght@600;700;800&family=JetBrains+Mono:wght@600;700&family=Montserrat:wght@700;800;900&family=Oswald:wght@600;700&family=Playfair+Display:wght@700;800&family=Poppins:wght@700;800&family=Space+Grotesk:wght@700&display=swap";

export interface AsmVideoProps {
  project: ProjectSpec;
  assetBaseUrl?: string;
  showCaptions?: boolean;
  showSafeZone?: boolean;
}

const LayerItem: React.FC<{
  layer: LayerSpec;
  camX: number;
  localFrame: number;
  fps: number;
  assetBaseUrl?: string;
}> = ({ layer, camX, localFrame, fps, assetBaseUrl }) => {
  const t = localFrame / fps;
  const speed = layer.speed ?? 1.5;
  const amount = layer.amount ?? 10;
  const phase = layer.phase ?? 0;

  let offsetY = 0;
  let rotDeg = 0;

  if (layer.anim === 'bob') {
    offsetY = Math.sin(t * speed * Math.PI * 2 + phase) * amount;
  } else if (layer.anim === 'sway') {
    rotDeg = Math.sin(t * speed * Math.PI * 2 + phase) * amount;
  }

  const src = assetBaseUrl
    ? `${assetBaseUrl}/${layer.src.replace(/^\/+/, '')}`
    : staticFile(layer.src);

  return (
    <Img
      src={src}
      style={{
        position: 'absolute',
        left: layer.x - camX * layer.k,
        top: layer.y + offsetY,
        width: layer.w,
        height: layer.h,
        objectFit: 'contain',
        transform: rotDeg !== 0 ? `rotate(${rotDeg}deg)` : undefined,
      }}
    />
  );
};

const ShotView: React.FC<{
  shot: ShotSpec;
  width: number;
  height: number;
  globalMode?: '2.5d' | 'spatial';
  assetBaseUrl?: string;
}> = ({ shot, width, height, globalMode, assetBaseUrl }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const span = Math.max(1, shot.end - shot.start - 1);

  const camX = interpolate(f, [0, span], shot.cam, {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const zoom = interpolate(f, [0, span], shot.zoom, {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const showSpatial = shot.spatial?.enabled || globalMode === 'spatial';

  return (
    <AbsoluteFill
      style={{
        backgroundColor: shot.spatial?.bgColor ?? '#0F172A',
        overflow: 'hidden',
      }}
    >
      {showSpatial && (
        <SpatialScene
          width={width}
          height={height}
          accentColor={shot.spatial?.accentColor}
          bgColor={shot.spatial?.bgColor}
        />
      )}

      <AbsoluteFill
        style={{
          transform: `scale(${zoom})`,
          transformOrigin: '50% 50%',
        }}
      >
        {shot.layers.map((layer, idx) => (
          <LayerItem
            key={`${layer.src}-${idx}`}
            layer={layer}
            camX={camX}
            localFrame={f}
            fps={fps}
            assetBaseUrl={assetBaseUrl}
          />
        ))}
      </AbsoluteFill>

      {shot.label && (
        <div
          style={{
            position: 'absolute',
            top: 96,
            left: 64,
            padding: '10px 20px',
            borderRadius: 999,
            backgroundColor: 'rgba(15, 23, 42, 0.85)',
            border: '1.5px solid rgba(255, 255, 255, 0.22)',
            color: '#F8FAFC',
            fontSize: 28,
            fontWeight: 700,
            letterSpacing: 0.3,
          }}
        >
          {shot.label}
        </div>
      )}
    </AbsoluteFill>
  );
};

const SubtitleOverlay: React.FC<{
  cue: CaptionCue;
  styleSpec: SubtitleStyleSpec;
  frame: number;
  fps: number;
}> = ({ cue, styleSpec, frame, fps }) => {
  const localF = Math.max(0, frame - cue.start_frame);
  const cueSpan = Math.max(1, cue.end_frame_exclusive - cue.start_frame);
  const progress = Math.min(1, Math.max(0, localF / cueSpan));

  const textStr = styleSpec.uppercase ? cue.text.toUpperCase() : cue.text;
  const allWords = textStr.split(/\s+/).filter(Boolean);
  if (allWords.length === 0) return null;

  const chunkSize =
    styleSpec.wordsPerChunk && styleSpec.wordsPerChunk > 0
      ? styleSpec.wordsPerChunk
      : allWords.length;

  const globalWordIdx = Math.min(allWords.length - 1, Math.floor(progress * allWords.length));
  const chunkIdx = Math.floor(globalWordIdx / chunkSize);
  const chunkStart = chunkIdx * chunkSize;
  const visibleWords = allWords.slice(chunkStart, chunkStart + chunkSize);
  const activeInChunk = globalWordIdx - chunkStart;

  const framesPerChunk = cueSpan / Math.max(1, Math.ceil(allWords.length / chunkSize));
  const chunkLocalF = Math.max(0, localF - chunkIdx * framesPerChunk);

  const popScale =
    styleSpec.preset === 'kinetic-pop' || styleSpec.preset === 'bold-reels'
      ? spring({ frame: chunkLocalF, fps, config: { damping: 12, stiffness: 240 } })
      : 1;

  const positionStyle: React.CSSProperties =
    styleSpec.position === 'top'
      ? { top: 210, transform: `scale(${popScale})` }
      : styleSpec.position === 'center'
      ? { top: '46%', transform: `translateY(-50%) scale(${popScale})` }
      : { bottom: 220, transform: `scale(${popScale})` };

  const useBox = Boolean(styleSpec.showBox);

  const textShadow = useBox
    ? undefined
    : styleSpec.preset === 'neon-glow'
    ? `0 0 14px ${styleSpec.accentColor}, 0 0 28px ${styleSpec.accentColor}, 0 3px 8px rgba(0,0,0,0.95)`
    : '0 4px 0 rgba(0,0,0,0.95), 0 8px 20px rgba(0,0,0,0.9), -2px -2px 0 rgba(0,0,0,0.85), 2px -2px 0 rgba(0,0,0,0.85), -2px 2px 0 rgba(0,0,0,0.85), 2px 2px 0 rgba(0,0,0,0.85)';

  return (
    <div
      style={{
        position: 'absolute',
        left: 64,
        right: 64,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        ...positionStyle,
      }}
    >
      <div
        style={{
          backgroundColor: useBox ? styleSpec.bgColor : 'transparent',
          color: styleSpec.textColor,
          padding: useBox ? '16px 26px' : '6px 10px',
          borderRadius: useBox ? 16 : 0,
          border: useBox ? `2px solid ${styleSpec.accentColor}` : 'none',
          fontFamily: styleSpec.fontFamily,
          fontSize: styleSpec.fontSize,
          fontWeight: 800,
          lineHeight: 1.25,
          textAlign: 'center',
          textShadow,
          boxShadow: useBox ? '0 10px 30px rgba(0,0,0,0.45)' : 'none',
        }}
      >
        {styleSpec.karaokeSync
          ? visibleWords.map((w, i) => {
              const isCurrent = i === activeInChunk;
              const isSpoken = i <= activeInChunk;
              return (
                <span
                  key={`${chunkIdx}-${i}`}
                  style={{
                    color: isSpoken ? styleSpec.accentColor : styleSpec.textColor,
                    display: 'inline-block',
                    transform: isCurrent ? 'scale(1.08)' : 'scale(1)',
                    transition: 'transform 0.08s ease-out',
                    marginRight: i < visibleWords.length - 1 ? '0.28em' : 0,
                  }}
                >
                  {w}
                </span>
              );
            })
          : visibleWords.join(' ')}
      </div>
    </div>
  );
};

export const AsmVideo: React.FC<AsmVideoProps> = ({
  project,
  assetBaseUrl,
  showCaptions = true,
  showSafeZone = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const activeCaption = project.captions.find(
    (c) => frame >= c.start_frame && frame < c.end_frame_exclusive
  );

  const audioSrc = project.audio
    ? assetBaseUrl
      ? `${assetBaseUrl}/${project.audio.replace(/^\/+/, '')}`
      : staticFile(project.audio)
    : null;

  const subStyle = project.subtitleStyle ?? DEFAULT_SUBTITLE_STYLE;

  return (
    <AbsoluteFill style={{ backgroundColor: '#09090B', fontFamily: "'Inter', system-ui, sans-serif" }}>
      <link rel="stylesheet" href={GOOGLE_FONTS_CSS} />
      {audioSrc && <Audio src={audioSrc} />}

      {project.shots.map((shot, idx) => {
        const dur = Math.max(1, shot.end - shot.start);
        return (
          <Sequence key={idx} from={shot.start} durationInFrames={dur}>
            <ShotView
              shot={shot}
              width={project.width}
              height={project.height}
              globalMode={project.mode}
              assetBaseUrl={assetBaseUrl}
            />
          </Sequence>
        );
      })}

      {showCaptions && activeCaption && (
        <SubtitleOverlay
          cue={activeCaption}
          styleSpec={subStyle}
          frame={frame}
          fps={fps}
        />
      )}

      {showSafeZone && (
        <div
          style={{
            position: 'absolute',
            top: 220,
            bottom: 420,
            left: 60,
            right: 140,
            border: '2px dashed rgba(59, 130, 246, 0.7)',
            borderRadius: 12,
            pointerEvents: 'none',
          }}
        />
      )}
    </AbsoluteFill>
  );
};
