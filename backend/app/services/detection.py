"""Sensor impact and fall detection threshold evaluation."""

import math
from dataclasses import dataclass


@dataclass
class DetectionResult:
    g_force: float
    gyro_magnitude: float
    impact_detected: bool
    fall_detected: bool
    triggered: bool
    trigger_type: str
    reason: str


def evaluate_sensor_reading(
    ax: float,
    ay: float,
    az: float,
    gx: float = 0.0,
    gy: float = 0.0,
    gz: float = 0.0,
    impact_g_threshold: float = 3.2,
    gyro_dps_threshold: float = 250.0,
) -> DetectionResult:
    """
    Evaluate raw accelerometer (m/s^2) and gyroscope (deg/s) readings.

    - Impact spike: total G-force >= impact_g_threshold (default 3.2g).
    - Sudden fall: near-freefall (< 0.45g) combined with rapid angular rotation
      (>= gyro_dps_threshold * 0.6) OR high angular velocity + moderate impact (>= 2.2g).
    """
    accel_mag = math.sqrt(ax * ax + ay * ay + az * az)
    g_force = round(accel_mag / 9.81, 3)
    gyro_mag = round(math.sqrt(gx * gx + gy * gy + gz * gz), 2)

    impact_detected = g_force >= impact_g_threshold
    freefall_spin = g_force <= 0.45 and gyro_mag >= (gyro_dps_threshold * 0.6)
    tumble_impact = g_force >= 2.2 and gyro_mag >= gyro_dps_threshold
    fall_detected = freefall_spin or tumble_impact

    triggered = impact_detected or fall_detected
    if impact_detected:
        trigger_type = "crash"
        reason = f"High-G impact detected ({g_force}g >= {impact_g_threshold}g threshold)."
    elif fall_detected:
        trigger_type = "fall"
        reason = f"Sudden fall/tumble detected ({g_force}g, {gyro_mag} deg/s)."
    else:
        trigger_type = "normal"
        reason = f"Normal motion ({g_force}g, {gyro_mag} deg/s)."

    return DetectionResult(
        g_force=g_force,
        gyro_magnitude=gyro_mag,
        impact_detected=impact_detected,
        fall_detected=fall_detected,
        triggered=triggered,
        trigger_type=trigger_type,
        reason=reason,
    )
