// Optional offline recipe. No model/rig/texture replacement or runtime SDK.
import { execFileSync } from 'node:child_process';
import process from 'node:process';
for (const id of ['01', '04', '07']) {
  execFileSync(process.execPath, ['scripts/art/pose-character.mjs'], {
    env: {
      ...process.env,
      ROCKETBOX_DESTINATION: `public/assets/city/pedestrian-adult-${id}.glb`,
    },
    stdio: 'inherit',
  });
}
