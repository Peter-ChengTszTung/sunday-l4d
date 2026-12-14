import { FILLMODE_FILL_WINDOW, RESOLUTION_FIXED, type Application } from 'playcanvas';

/** Reuse the bounds PlayCanvas measures before every update. Reading
 * canvas.clientWidth during render would force synchronous layout after
 * waypoint, nameplate and HUD writes. Keep CSS pixels separate from the
 * physical backbuffer and any world-only dynamic targets. */
export function fitWindow(app: Application, cap: number, percent = 100) {
  const device = app.graphicsDevice;
  const ratio = () =>
    percent === 100 ? cap : (Math.min(cap, window.devicePixelRatio) * percent) / 100;
  device.maxPixelRatio = ratio();
  app.setCanvasFillMode(FILLMODE_FILL_WINDOW);
  device.updateClientRect();
  const rect = device.clientRect;
  app.setCanvasResolution(RESOLUTION_FIXED, Math.round(rect.width), Math.round(rect.height));
  // Let the device apply the existing DPR cap including on a move between
  // monitors. It only replaces the backbuffer when the pixel size changes.
  const sync = () => {
    if (percent !== 100 && device.maxPixelRatio !== ratio()) device.maxPixelRatio = ratio();
    device.resizeCanvas(Math.round(rect.width), Math.round(rect.height));
  };
  const resize = () => {
    app.resizeCanvas();
    device.updateClientRect();
    sync();
  };
  app.on('update', sync);
  window.addEventListener('resize', resize);
  app.once('destroy', () => window.removeEventListener('resize', resize));
  return (value: number, scale = 100) => {
    cap = value;
    percent = scale;
    device.maxPixelRatio = ratio();
    resize();
  };
}
