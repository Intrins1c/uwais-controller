package com.uwaiscontroller.hid

import android.view.InputDevice
import android.view.KeyEvent
import android.view.MotionEvent
import kotlin.math.abs

/** Snapshot of physical handheld/gamepad controls captured by [MainActivity]. */
data class PhysicalGamepadState(
    val buttons: Int = 0,
    val dpadUp: Boolean = false,
    val dpadDown: Boolean = false,
    val dpadLeft: Boolean = false,
    val dpadRight: Boolean = false,
    val lx: Float = 0f,
    val ly: Float = 0f,
    val rx: Float = 0f,
    val ry: Float = 0f,
    val lt: Float = 0f,
    val rt: Float = 0f,
)

/**
 * Captures physical gamepad keys and joystick/trigger motion from Android's
 * input system and forwards deduplicated state changes to [HidDeviceModule].
 */
object PhysicalGamepadBridge {
  private val lock = Any()

  @Volatile private var listener: ((PhysicalGamepadState) -> Unit)? = null

  private var keyButtons = 0
  private var keyDpadUp = false
  private var keyDpadDown = false
  private var keyDpadLeft = false
  private var keyDpadRight = false

  private var hatUp = false
  private var hatDown = false
  private var hatLeft = false
  private var hatRight = false

  private var lx = 0f
  private var ly = 0f
  private var rx = 0f
  private var ry = 0f
  private var lt = 0f
  private var rt = 0f

  private var lastEmitted = PhysicalGamepadState()

  fun setListener(newListener: ((PhysicalGamepadState) -> Unit)?) {
    val current = synchronized(lock) {
      listener = newListener
      lastEmitted
    }
    if (newListener != null && current != PhysicalGamepadState()) {
      newListener(current)
    }
  }

  fun onKeyEvent(event: KeyEvent): Boolean {
    val action = event.action
    if (action != KeyEvent.ACTION_DOWN && action != KeyEvent.ACTION_UP) {
      return false
    }

    val pressed = action == KeyEvent.ACTION_DOWN
    val bit = buttonBitForKeyCode(event.keyCode)
    if (bit != null) {
      if (event.repeatCount > 0) {
        return true
      }
      val toEmit = synchronized(lock) {
        keyButtons = if (pressed) {
          keyButtons or (1 shl bit)
        } else {
          keyButtons and (1 shl bit).inv()
        }
        buildStateIfChanged()
      }
      if (toEmit != null) {
        listener?.invoke(toEmit)
      }
      return true
    }

    if (isGamepadSource(event) && isDpadKeyCode(event.keyCode)) {
      if (event.repeatCount > 0) {
        return true
      }
      val toEmit = synchronized(lock) {
        when (event.keyCode) {
          KeyEvent.KEYCODE_DPAD_UP -> keyDpadUp = pressed
          KeyEvent.KEYCODE_DPAD_DOWN -> keyDpadDown = pressed
          KeyEvent.KEYCODE_DPAD_LEFT -> keyDpadLeft = pressed
          KeyEvent.KEYCODE_DPAD_RIGHT -> keyDpadRight = pressed
        }
        buildStateIfChanged()
      }
      if (toEmit != null) {
        listener?.invoke(toEmit)
      }
      return true
    }

    return false
  }

  fun onGenericMotionEvent(event: MotionEvent): Boolean {
    val isJoystickOrGamepad =
        event.isFromSource(InputDevice.SOURCE_JOYSTICK) ||
            event.isFromSource(InputDevice.SOURCE_GAMEPAD)
    if (!isJoystickOrGamepad || event.action != MotionEvent.ACTION_MOVE) {
      return false
    }

    val nextLx = event.getAxisValue(MotionEvent.AXIS_X).coerceIn(-1f, 1f)
    val nextLy = event.getAxisValue(MotionEvent.AXIS_Y).coerceIn(-1f, 1f)

    val z = event.getAxisValue(MotionEvent.AXIS_Z)
    val rz = event.getAxisValue(MotionEvent.AXIS_RZ)
    val (rawRx, rawRy) =
        if (abs(z) < 0.001f && abs(rz) < 0.001f) {
          event.getAxisValue(MotionEvent.AXIS_RX) to event.getAxisValue(MotionEvent.AXIS_RY)
        } else {
          z to rz
        }
    val nextRx = rawRx.coerceIn(-1f, 1f)
    val nextRy = rawRy.coerceIn(-1f, 1f)

    val nextLt =
        maxOf(
                event.getAxisValue(MotionEvent.AXIS_LTRIGGER),
                event.getAxisValue(MotionEvent.AXIS_BRAKE),
            )
            .coerceIn(0f, 1f)
    val nextRt =
        maxOf(
                event.getAxisValue(MotionEvent.AXIS_RTRIGGER),
                event.getAxisValue(MotionEvent.AXIS_GAS),
            )
            .coerceIn(0f, 1f)

    val hatX = event.getAxisValue(MotionEvent.AXIS_HAT_X)
    val hatY = event.getAxisValue(MotionEvent.AXIS_HAT_Y)

    val toEmit = synchronized(lock) {
      lx = nextLx
      ly = nextLy
      rx = nextRx
      ry = nextRy
      lt = nextLt
      rt = nextRt
      hatLeft = hatX < -0.5f
      hatRight = hatX > 0.5f
      hatUp = hatY < -0.5f
      hatDown = hatY > 0.5f
      buildStateIfChanged()
    }
    if (toEmit != null) {
      listener?.invoke(toEmit)
    }
    return true
  }

  fun reset() {
    val toEmit = synchronized(lock) {
      keyButtons = 0
      keyDpadUp = false
      keyDpadDown = false
      keyDpadLeft = false
      keyDpadRight = false
      hatUp = false
      hatDown = false
      hatLeft = false
      hatRight = false
      lx = 0f
      ly = 0f
      rx = 0f
      ry = 0f
      lt = 0f
      rt = 0f
      buildStateIfChanged()
    }
    if (toEmit != null) {
      listener?.invoke(toEmit)
    }
  }

  private fun buildStateIfChanged(): PhysicalGamepadState? {
    val next =
        PhysicalGamepadState(
            buttons = keyButtons,
            dpadUp = keyDpadUp || hatUp,
            dpadDown = keyDpadDown || hatDown,
            dpadLeft = keyDpadLeft || hatLeft,
            dpadRight = keyDpadRight || hatRight,
            lx = lx,
            ly = ly,
            rx = rx,
            ry = ry,
            lt = lt,
            rt = rt,
        )
    if (next == lastEmitted) {
      return null
    }
    lastEmitted = next
    return next
  }

  private fun isGamepadSource(event: KeyEvent): Boolean =
      event.isFromSource(InputDevice.SOURCE_GAMEPAD) ||
          event.isFromSource(InputDevice.SOURCE_JOYSTICK) ||
          event.isFromSource(InputDevice.SOURCE_DPAD)

  private fun isDpadKeyCode(keyCode: Int): Boolean =
      when (keyCode) {
        KeyEvent.KEYCODE_DPAD_UP,
        KeyEvent.KEYCODE_DPAD_DOWN,
        KeyEvent.KEYCODE_DPAD_LEFT,
        KeyEvent.KEYCODE_DPAD_RIGHT -> true
        else -> false
      }

  /** Matches GAMEPAD_BUTTON_BITS in src/hid/gamepad.ts. */
  private fun buttonBitForKeyCode(keyCode: Int): Int? =
      when (keyCode) {
        KeyEvent.KEYCODE_BUTTON_A -> 0
        KeyEvent.KEYCODE_BUTTON_B -> 1
        KeyEvent.KEYCODE_BUTTON_C -> 2
        KeyEvent.KEYCODE_BUTTON_X -> 3
        KeyEvent.KEYCODE_BUTTON_Y -> 4
        KeyEvent.KEYCODE_BUTTON_Z -> 5
        KeyEvent.KEYCODE_BUTTON_L1 -> 6
        KeyEvent.KEYCODE_BUTTON_R1 -> 7
        KeyEvent.KEYCODE_BUTTON_L2 -> 8
        KeyEvent.KEYCODE_BUTTON_R2 -> 9
        KeyEvent.KEYCODE_BUTTON_SELECT -> 10
        KeyEvent.KEYCODE_BUTTON_START -> 11
        KeyEvent.KEYCODE_BUTTON_MODE -> 12
        KeyEvent.KEYCODE_BUTTON_THUMBL -> 13
        KeyEvent.KEYCODE_BUTTON_THUMBR -> 14
        KeyEvent.KEYCODE_MEDIA_RECORD -> 15
        else -> null
      }
}
