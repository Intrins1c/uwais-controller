package com.uwaiscontroller.hid

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import android.view.Surface
import android.view.WindowManager

data class GyroSample(
    val pitch: Float,
    val yaw: Float,
    val roll: Float,
    val dt: Float,
)

/**
 * Streams screen-aligned gyroscope angular velocity samples only while enabled,
 * keeping battery usage at zero when gyro aiming is turned off.
 */
class GyroSensorBridge(
    private val context: Context,
    private val onSample: (GyroSample) -> Unit,
) : SensorEventListener {
  private val sensorManager: SensorManager? =
      context.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
  private val gyroSensor: Sensor? = sensorManager?.getDefaultSensor(Sensor.TYPE_GYROSCOPE)

  @Volatile private var enabled = false
  private var lastTimestampNs: Long = 0L

  fun setEnabled(next: Boolean) {
    if (next == enabled) return
    enabled = next
    lastTimestampNs = 0L
    if (next) {
      val sensor = gyroSensor ?: return
      sensorManager?.registerListener(this, sensor, SensorManager.SENSOR_DELAY_GAME)
    } else {
      sensorManager?.unregisterListener(this)
    }
  }

  fun release() {
    enabled = false
    lastTimestampNs = 0L
    sensorManager?.unregisterListener(this)
  }

  override fun onSensorChanged(event: SensorEvent) {
    if (!enabled || event.values.size < 3) return

    val timestamp = event.timestamp
    if (lastTimestampNs == 0L) {
      lastTimestampNs = timestamp
      return
    }
    val dt = ((timestamp - lastTimestampNs) / 1_000_000_000.0).toFloat().coerceIn(0.001f, 0.1f)
    lastTimestampNs = timestamp

    val rawX = event.values[0]
    val rawY = event.values[1]
    val rawZ = event.values[2]

    // Remap hardware axes to screen-aligned (pitch, yaw, roll).
    val (pitch, yaw, roll) =
        when (currentRotation()) {
          Surface.ROTATION_90 -> Triple(-rawY, rawX, rawZ)
          Surface.ROTATION_270 -> Triple(rawY, -rawX, rawZ)
          Surface.ROTATION_180 -> Triple(-rawX, -rawY, rawZ)
          else -> Triple(rawX, rawY, rawZ)
        }

    onSample(GyroSample(pitch = pitch, yaw = yaw, roll = roll, dt = dt))
  }

  override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {
    // No action needed.
  }

  private fun currentRotation(): Int {
    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        context.display?.rotation ?: Surface.ROTATION_90
      } else {
        @Suppress("DEPRECATION")
        val wm = context.getSystemService(Context.WINDOW_SERVICE) as? WindowManager
        @Suppress("DEPRECATION")
        wm?.defaultDisplay?.rotation ?: Surface.ROTATION_90
      }
    } catch (_: Exception) {
      Surface.ROTATION_90
    }
  }
}
