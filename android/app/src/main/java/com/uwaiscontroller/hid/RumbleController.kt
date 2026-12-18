package com.uwaiscontroller.hid

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import kotlin.math.roundToInt

/**
 * Translates Xbox Series X|S BLE HID Output Report 3 (PID Set Effect Report)
 * rumble packets into Android vibrator pulses.
 */
class RumbleController(context: Context) {
  private val vibrator: Vibrator? =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        context.getSystemService(VibratorManager::class.java)?.defaultVibrator
      } else {
        @Suppress("DEPRECATION")
        context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
      }

  @Volatile var enabled: Boolean = true

  fun setRumbleEnabled(next: Boolean) {
    enabled = next
    if (!next) {
      cancel()
    }
  }

  /**
   * Handles either an 8-byte payload (`[enableMask, lt, rt, leftGrip, rightGrip, duration10ms, startDelay10ms, loopCount]`)
   * or a 9-byte payload prefixed with Report ID `0x03`.
   */
  fun handleXboxOutputReport(data: ByteArray) {
    if (!enabled) {
      cancel()
      return
    }
    val offset =
        when {
          data.size >= 9 && (data[0].toInt() and 0xFF) == BleXboxDescriptor.REPORT_ID_RUMBLE -> 1
          data.size >= 8 -> 0
          else -> return
        }

    val enableMask = data[offset].toInt() and 0x0F
    val leftTrigger = if ((enableMask and 0x02) != 0) (data[offset + 1].toInt() and 0xFF) * 0.7f else 0f
    val rightTrigger = if ((enableMask and 0x01) != 0) (data[offset + 2].toInt() and 0xFF) * 0.7f else 0f
    val leftGrip = if ((enableMask and 0x08) != 0) (data[offset + 3].toInt() and 0xFF).toFloat() else 0f
    val rightGrip = if ((enableMask and 0x04) != 0) (data[offset + 4].toInt() and 0xFF).toFloat() else 0f

    val intensity = maxOf(leftTrigger, rightTrigger, leftGrip, rightGrip).coerceIn(0f, 100f)
    val duration10ms = data[offset + 5].toInt() and 0xFF
    val loopCount = data[offset + 7].toInt() and 0xFF

    if (intensity <= 0f || duration10ms == 0) {
      cancel()
      return
    }

    val durationMs = (duration10ms * 10L * (loopCount + 1L)).coerceIn(25L, 3000L)
    val amplitude = ((intensity / 100f) * 255f).roundToInt().coerceIn(1, 255)

    val device = vibrator ?: return
    try {
      if (device.hasVibrator()) {
        val effect =
            if (device.hasAmplitudeControl()) {
              VibrationEffect.createOneShot(durationMs, amplitude)
            } else {
              VibrationEffect.createOneShot(durationMs, VibrationEffect.DEFAULT_AMPLITUDE)
            }
        device.vibrate(effect)
      }
    } catch (_: Exception) {
      // Ignore transient vibrator errors or missing hardware support.
    }
  }

  fun cancel() {
    try {
      vibrator?.cancel()
    } catch (_: Exception) {
      // Ignored.
    }
  }
}
