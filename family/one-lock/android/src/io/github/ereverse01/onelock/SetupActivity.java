package io.github.ereverse01.onelock;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** 접근성 권한을 켜는 방법을 알려주는 화면. 켜고 돌아오면 스스로 닫힌다. */
public class SetupActivity extends Activity {
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        int pad = Math.round(24 * getResources().getDisplayMetrics().density);

        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER_VERTICAL);
        box.setPadding(pad, pad, pad, pad);

        addText(box, R.string.setup_title, 26, 0);
        addText(box, R.string.setup_body, 18, pad);
        addButton(box, R.string.open_settings, pad,
                new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS));
        addText(box, R.string.setup_blocked, 16, pad * 2);
        addButton(box, R.string.open_app_info, pad / 2,
                new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.fromParts("package", getPackageName(), null)));

        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setFitsSystemWindows(true);
        scroll.addView(box);
        setContentView(scroll);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (LockService.isEnabled(this)) finish();
    }

    private void addText(LinearLayout box, int text, int sp, int top) {
        TextView view = new TextView(this);
        view.setText(text);
        view.setTextSize(sp);
        view.setTextColor(0xFF1B2430);
        view.setLineSpacing(0, 1.25f);
        box.addView(view, params(top));
    }

    private void addButton(LinearLayout box, int text, int top, Intent intent) {
        Button button = new Button(this);
        button.setText(text);
        button.setTextSize(18);
        button.setOnClickListener(v -> startActivity(intent));
        box.addView(button, params(top));
    }

    private static LinearLayout.LayoutParams params(int top) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = top;
        return p;
    }
}
