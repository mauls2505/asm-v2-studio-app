import React from 'react';
import { Composition } from 'remotion';
import { AsmVideo, type AsmVideoProps } from './Video';
import { SAMPLE_PROJECT } from '../lib/sampleProject';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="AsmProject"
      component={AsmVideo}
      durationInFrames={SAMPLE_PROJECT.durationInFrames}
      fps={SAMPLE_PROJECT.fps}
      width={SAMPLE_PROJECT.width}
      height={SAMPLE_PROJECT.height}
      defaultProps={{ project: SAMPLE_PROJECT } satisfies AsmVideoProps}
      calculateMetadata={({ props }) => ({
        durationInFrames: props.project.durationInFrames,
        fps: props.project.fps,
        width: props.project.width,
        height: props.project.height,
      })}
    />
  );
};
