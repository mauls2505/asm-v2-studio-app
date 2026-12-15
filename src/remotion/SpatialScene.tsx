'use client';

import React from 'react';
import { ThreeCanvas } from '@remotion/three';
import { useCurrentFrame, useVideoConfig } from 'remotion';

interface SpatialSceneProps {
  width: number;
  height: number;
  accentColor?: string;
  bgColor?: string;
}

const RotatingArtifact: React.FC<{ accentColor: string }> = ({ accentColor }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  return (
    <group rotation={[t * 0.45, t * 0.7, 0]}>
      <mesh position={[0, Math.sin(t * 2) * 0.2, 0]}>
        <icosahedronGeometry args={[1.35, 1]} />
        <meshStandardMaterial color={accentColor} wireframe />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, t * 0.5]}>
        <torusGeometry args={[2.1, 0.04, 16, 64]} />
        <meshStandardMaterial color="#E2E8F0" />
      </mesh>
    </group>
  );
};

export const SpatialScene: React.FC<SpatialSceneProps> = ({
  width,
  height,
  accentColor = '#3B82F6',
  bgColor = '#0F172A',
}) => {
  const canvasStyle = React.useMemo(
    () => ({ position: 'absolute' as const, inset: 0, backgroundColor: bgColor }),
    [bgColor]
  );
  const cameraConfig = React.useMemo(
    () => ({ position: [0, 0, 5.5] as [number, number, number], fov: 45 }),
    []
  );

  return (
    <ThreeCanvas
      width={width}
      height={height}
      style={canvasStyle}
      camera={cameraConfig}
    >
      <ambientLight intensity={0.65} />
      <directionalLight position={[4, 6, 4]} intensity={1.2} />
      <RotatingArtifact accentColor={accentColor} />
    </ThreeCanvas>
  );
};
