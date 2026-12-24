package io.github.ereverse01.onelock;

import android.accessibilityservice.AccessibilityService;
import android.content.ComponentName;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.accessibility.AccessibilityEvent;

/**
 * 전원 버튼과 같은 방식으로 잠그므로 지문·얼굴 인식을 그대로 쓸 수 있다.
 * (기기 관리자 방식으로 잠그면 PIN을 다시 요구하는 기기가 있다.)
 */
public class LockService extends AccessibilityService {
    /** false로 바꾸면 화면이 꺼진 채로 잠긴다. */
    private static final boolean SHOW_LOCK_SCREEN = true;

    private static final long POLL_MS = 100;
    private static final long SETTLE_MS = 400;
    private static final long GIVE_UP_MS = 3000;

    // 모두 메인 스레드에서만 쓴다.
    private static LockService instance;
    private static long pendingUntil;

    private final Handler handler = new Handler(Looper.getMainLooper());

    static boolean isEnabled(Context context) {
        String enabled = Settings.Secure.getString(context.getContentResolver(),
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        if (enabled == null) return false;
        ComponentName self = new ComponentName(context, LockService.class);
        for (String name : enabled.split(":")) {
            if (self.equals(ComponentName.unflattenFromString(name))) return true;
        }
        return false;
    }

    /** 서비스가 아직 연결 중이면 연결되는 즉시 잠근다. */
    static void requestLock() {
        if (instance != null) {
            instance.lock();
        } else {
            pendingUntil = SystemClock.uptimeMillis() + GIVE_UP_MS;
        }
    }

    @Override
    protected void onServiceConnected() {
        instance = this;
        if (SystemClock.uptimeMillis() < pendingUntil) lock();
        pendingUntil = 0;
    }

    private void lock() {
        handler.removeCallbacksAndMessages(null);
        if (performGlobalAction(GLOBAL_ACTION_LOCK_SCREEN) && SHOW_LOCK_SCREEN) {
            wakeWhenOff(SystemClock.uptimeMillis() + GIVE_UP_MS);
        }
    }

    /** 화면이 완전히 꺼진 것을 확인한 뒤 켜야 잠금화면이 나온다. */
    private void wakeWhenOff(long deadline) {
        handler.postDelayed(() -> {
            if (!getSystemService(PowerManager.class).isInteractive()) {
                handler.postDelayed(this::wake, SETTLE_MS);
            } else if (SystemClock.uptimeMillis() < deadline) {
                wakeWhenOff(deadline);
            }
        }, POLL_MS);
    }

    @SuppressWarnings("deprecation")
    private void wake() {
        getSystemService(PowerManager.class).newWakeLock(
                PowerManager.SCREEN_BRIGHT_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP,
                "onelock:show").acquire(1000);
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (instance == this) instance = null;
        super.onDestroy();
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) { }

    @Override
    public void onInterrupt() { }
}
