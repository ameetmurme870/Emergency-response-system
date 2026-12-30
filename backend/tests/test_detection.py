"""Tests for automatic accident/fall detection thresholds."""

from app.services.detection import evaluate_sensor_reading


def test_normal_stationary_reading_does_not_trigger():
    # ~1g stationary on Z axis
    res = evaluate_sensor_reading(ax=0.1, ay=0.2, az=9.8, gx=1.0, gy=0.5, gz=0.2)
    assert res.triggered is False
    assert res.trigger_type == "normal"
    assert 0.9 <= res.g_force <= 1.1


def test_high_g_impact_triggers_crash():
    # ~4.5g impact spike
    res = evaluate_sensor_reading(ax=35.0, ay=25.0, az=10.0, gx=20.0, gy=10.0, gz=5.0, impact_g_threshold=3.2)
    assert res.triggered is True
    assert res.impact_detected is True
    assert res.trigger_type == "crash"
    assert res.g_force >= 3.2


def test_freefall_with_spin_triggers_fall():
    # Near-zero G freefall + rapid rotation
    res = evaluate_sensor_reading(ax=1.0, ay=1.0, az=1.5, gx=180.0, gy=120.0, gz=60.0, gyro_dps_threshold=250.0)
    assert res.triggered is True
    assert res.fall_detected is True
    assert res.trigger_type == "fall"


def test_custom_threshold_is_respected():
    # 3.5g impact should NOT trigger if threshold is raised to 5.0g
    res = evaluate_sensor_reading(ax=34.3, ay=0.0, az=0.0, impact_g_threshold=5.0)
    assert res.triggered is False
