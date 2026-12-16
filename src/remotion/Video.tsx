import React, { useEffect, useState } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { SpatialScene } from './SpatialScene';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smoothstep = (u: number) => u * u * (3 - 2 * u);

export interface AsmVideoProps {
  project: any;
  assetBaseUrl?: string;
  showCaptions?: boolean;
  showSafeZone?: boolean;
}

export const AsmVideo: React.FC<AsmVideoProps> = ({
  project,
  assetBaseUrl,
  showCaptions = true,
  showSafeZone = false,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const time = frame / fps;

  const resolveAsset = (src: string) => {
    const clean = String(src || '').replace(/^\/+/, '');
    if (assetBaseUrl) {
      return `${assetBaseUrl.replace(/\/$/, '')}/${clean}`;
    }
    return staticFile(clean);
  };

  const style = project?.captionStyle || project?.subtitleStyle || {};
  const fontName = style?.font || style?.fontFamily || 'Inter';
  const [fontHandle] = useState(() => delayRender(`Load font ${fontName}`));

  useEffect(() => {
    const id = 'asm-google-font';
    if (!document.getElementById(id)) {
      const link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fontName)}:wght@600;700;800&display=swap`;
      link.onload = () => continueRender(fontHandle);
      link.onerror = () => continueRender(fontHandle);
      document.head.appendChild(link);
    } else {
      continueRender(fontHandle);
    }
  }, [fontHandle, fontName]);

  const shots = project?.shots || [];
  const shot = shots.find((s: any) => frame >= s.start && frame < s.end) ?? shots[shots.length - 1];
  const localFrame = shot ? frame - shot.start : frame;
  const shotSpan = shot ? Math.max(1, shot.end - shot.start) : 1;
  const u = smoothstep(clamp01(localFrame / shotSpan));

  const cam = shot?.cam || [0, 0];
  const zoomRange = shot?.zoom || [1, 1];
  const camX = interpolate(u, [0, 1], [cam[0], cam[1]]);
  const zoom = interpolate(u, [0, 1], [zoomRange[0], zoomRange[1]]);

  const captions = project?.captions || [];
  const activeCaption = captions.find((c: any) => frame >= c.start_frame && frame < c.end_frame_exclusive);
  const preset = style.preset || 'slide';
  const capProg = activeCaption ? clamp01((frame - activeCaption.start_frame) / 6) : 1;
  const capY = preset === 'slide' ? interpolate(capProg, [0, 1], [28, 0]) : 0;
  const capScale = preset === 'pop' ? interpolate(capProg, [0, 0.7, 1], [0.82, 1.06, 1.0]) : 1;
  const capOpacity = activeCaption ? interpolate(clamp01((frame - activeCaption.start_frame) / 4), [0, 1], [0, 1]) : 0;

  const isSpatial = project?.mode === 'spatial' || project?.mode === '3d-spatial';

  return (
    <AbsoluteFill style={{ backgroundColor: style.bg || '#182B31', overflow: 'hidden' }}>
      {project?.audio && <Audio src={resolveAsset(project.audio)} />}

      {isSpatial ? (
        <SpatialScene project={project} width={width} height={height} />
      ) : (
        <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: '50% 45%' }}>
          {(shot?.layers || []).map((layer: any, idx: number) => {
            const dx = camX * (layer.k ?? 0.5);
            let dy = 0;
            let rot = 0;
            const speed = layer.speed ?? 1.5;
            const amount = layer.amount ?? 8;
            const phase = layer.phase ?? 0;
            if (layer.anim === 'bob') dy = amount * Math.sin(time * speed * Math.PI + phase);
            if (layer.anim === 'sway') rot = amount * 0.25 * Math.sin(time * speed * Math.PI + phase);
            return (
              <img
                key={`${shot?.id || 'shot'}-${idx}`}
                src={resolveAsset(layer.src)}
                style={{
                  position: 'absolute',
                  left: layer.x ?? 0,
                  top: layer.y ?? 0,
                  width: layer.w ?? width,
                  height: layer.h ?? height,
                  objectFit: 'cover',
                  transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg)`,
                }}
              />
            );
          })}
        </AbsoluteFill>
      )}

      {showSafeZone && (
        <div
          style={{
            position: 'absolute',
            top: style?.safeArea?.top ?? 220,
            bottom: style?.safeArea?.bottom ?? 420,
            left: 72,
            right: style?.safeArea?.right ?? 140,
            border: '2px dashed rgba(214, 182, 127, 0.7)',
            pointerEvents: 'none',
          }}
        />
      )}

      {showCaptions && activeCaption && (
        <div
          style={{
            position: 'absolute',
            left: 72,
            right: style?.safeArea?.right ?? 140,
            bottom: style?.safeArea?.bottom ?? 420,
            display: 'flex',
            justifyContent: 'center',
            opacity: capOpacity,
            transform: `translateY(${capY}px) scale(${capScale})`,
          }}
        >
          <span
            style={{
              fontFamily: fontName,
              fontSize: style.size || 52,
              fontWeight: 800,
              color: style.fg || '#F4E9D5',
              backgroundColor: style.showBox === false ? 'transparent' : (style.bg || '#182B31'),
              padding: style.showBox === false ? '0px' : '12px 24px',
              borderRadius: 12,
              border: style.showBox === false ? 'none' : `3px solid ${style.accent || '#D6B67F'}`,
              textAlign: 'center',
            }}
          >
            {activeCaption.text}
          </span>
        </div>
      )}
    </AbsoluteFill>
  );
};
