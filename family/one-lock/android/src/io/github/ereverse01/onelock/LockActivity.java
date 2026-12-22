package io.github.ereverse01.onelock;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/** 앱 아이콘. 권한이 켜져 있으면 바로 잠그고, 아니면 안내 화면을 연다. */
public class LockActivity extends Activity {
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (LockService.isEnabled(this)) {
            LockService.requestLock();
        } else {
            startActivity(new Intent(this, SetupActivity.class)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
        finish();
    }
}
