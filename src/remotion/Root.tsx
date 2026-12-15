import React from 'react';
import { Composition } from 'remotion';
import { AsmVideo, type AsmVideoProps } from './Video';
import { SAMPLE_PROJECT } from '../lib/sampleProject';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="AsmProject"
      component={AsmVideo as unknown as React.FC<Record<string, unknown>>}
      durationInFrames={SAMPLE_PROJECT.durationInFrames}
      fps={SAMPLE_PROJECT.fps}
      width={SAMPLE_PROJECT.width}
      height={SAMPLE_PROJECT.height}
      defaultProps={{ project: SAMPLE_PROJECT } as unknown as Record<string, unknown>}
      calculateMetadata={({ props }) => {
        const p = props as unknown as AsmVideoProps;
        return {
          durationInFrames: p.project.durationInFrames,
          fps: p.project.fps,
          width: p.project.width,
          height: p.project.height,
        };
      }}
    />
  );
};
