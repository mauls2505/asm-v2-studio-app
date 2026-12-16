import React from 'react';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smoothstep = (u: number) => u * u * (3 - 2 * u);

const CameraRig: React.FC<{ pos: [number, number, number]; target: [number, number, number] }> = ({ pos, target }) => {
  const { camera } = useThree();
  camera.position.set(pos[0], pos[1], pos[2]);
  camera.lookAt(target[0], target[1], target[2]);
  return null;
};

export const SpatialScene: React.FC<{ project: any; width: number; height: number }> = ({ project, width, height }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const time = frame / fps;

  const shot = project?.shots?.find((s: any) => frame >= s.start && frame < s.end) ?? project?.shots?.[0];
  const localFrame = shot ? frame - shot.start : frame;
  const u = shot ? smoothstep(clamp01(localFrame / Math.max(1, shot.end - shot.start))) : 0;

  const cam = shot?.camera3D ?? { posStart: [0, 1.8, 5], posEnd: [0.6, 2.0, 4.6], targetStart: [0, 0.8, 0], targetEnd: [0, 0.8, 0] };
  const pos: [number, number, number] = [
    interpolate(u, [0, 1], [cam.posStart[0], cam.posEnd[0]]),
    interpolate(u, [0, 1], [cam.posStart[1], cam.posEnd[1]]),
    interpolate(u, [0, 1], [cam.posStart[2], cam.posEnd[2]]),
  ];
  const target: [number, number, number] = [
    interpolate(u, [0, 1], [cam.targetStart[0], cam.targetEnd[0]]),
    interpolate(u, [0, 1], [cam.targetStart[1], cam.targetEnd[1]]),
    interpolate(u, [0, 1], [cam.targetStart[2], cam.targetEnd[2]]),
  ];

  const bg = shot?.night ? '#182B31' : '#F4E9D5';

  return (
    <ThreeCanvas width={width} height={height}>
      <color attach="background" args={[bg]} />
      <ambientLight intensity={0.85} />
      <directionalLight position={[4, 8, 5]} intensity={1.2} />
      <CameraRig pos={pos} target={target} />
      <mesh position={[0, -0.15, 0]}>
        <cylinderGeometry args={[4.5, 4.8, 0.3, 12]} />
        <meshStandardMaterial color={shot?.night ? '#61796F' : '#D6B67F'} flatShading />
      </mesh>
      <mesh position={[0, 0.9 + 0.1 * Math.sin(time * 2), 0]} rotation={[0, time * 0.6, 0]}>
        <icosahedronGeometry args={[0.9, 0]} />
        <meshStandardMaterial color="#963F35" flatShading />
      </mesh>
    </ThreeCanvas>
  );
};
