export interface MotionThresholdConfig {
  impactGThreshold: number;
  gyroDpsThreshold: number;
}

export interface MotionSpike {
  type: 'crash' | 'fall';
  gForce: number;
  gyroMag: number;
}

export function analyzeDeviceMotion(
  ev: DeviceMotionEvent,
  cfg: MotionThresholdConfig
): MotionSpike | null {
  const acc = ev.accelerationIncludingGravity || ev.acceleration;
  if (!acc) return null;

  const ax = acc.x ?? 0;
  const ay = acc.y ?? 0;
  const az = acc.z ?? 9.81;
  const totalAccel = Math.sqrt(ax * ax + ay * ay + az * az);
  const gForce = totalAccel / 9.81;

  const rot = ev.rotationRate;
  const gx = rot?.alpha ?? 0;
  const gy = rot?.beta ?? 0;
  const gz = rot?.gamma ?? 0;
  const gyroMag = Math.sqrt(gx * gx + gy * gy + gz * gz);

  if (gForce >= cfg.impactGThreshold) {
    return { type: 'crash', gForce: Number(gForce.toFixed(2)), gyroMag: Number(gyroMag.toFixed(1)) };
  }
  if ((gForce <= 0.45 && gyroMag >= cfg.gyroDpsThreshold * 0.6) || (gForce >= 2.2 && gyroMag >= cfg.gyroDpsThreshold)) {
    return { type: 'fall', gForce: Number(gForce.toFixed(2)), gyroMag: Number(gyroMag.toFixed(1)) };
  }
  return null;
}
