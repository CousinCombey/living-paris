/** Headed Chromium with the real GPU. LB_BROWSER=<path to another Chromium-based browser> uses that one instead, without a window and with an empty profile. On WSL it routes GL through d3d12; LB_LIBS adds a folder of shared libraries if needed. */
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const own = process.env.LB_BROWSER, wsl = existsSync('/dev/dxg'), libs = process.env.LB_LIBS ?? fileURLToPath(new URL('../../.geo/chromelibs/usr/lib/x86_64-linux-gnu', import.meta.url));
export const launch = (w = 1600, h = 900, extra = []) => chromium.launch({ ...(own ? { executablePath: own, headless: true } : { channel: 'chromium', headless: false }), args: [own && process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=gl', '--ignore-gpu-blocklist', '--no-sandbox', `--window-size=${w},${h}`, ...extra], env: { ...process.env, ...(wsl ? { GALLIUM_DRIVER: 'd3d12', MESA_D3D12_DEFAULT_ADAPTER_NAME: 'NVIDIA', MESA_LOADER_DRIVER_OVERRIDE: 'd3d12' } : {}), LD_LIBRARY_PATH: [existsSync(libs) ? libs : '', wsl ? '/usr/lib/wsl/lib' : '', process.env.LD_LIBRARY_PATH ?? ''].filter(Boolean).join(':') } });
