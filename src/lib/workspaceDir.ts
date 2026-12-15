import path from 'node:path';

export function getWorkspaceRoot(): string {
  if (process.env.ASM_WORKSPACE_DIR) {
    return process.env.ASM_WORKSPACE_DIR;
  }
  if (process.env.VERCEL) {
    return '/tmp/.asm-workspace';
  }
  return path.join(process.cwd(), '.asm-workspace');
}
