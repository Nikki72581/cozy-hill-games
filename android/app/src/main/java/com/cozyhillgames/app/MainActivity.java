package com.cozyhillgames.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        // Back: from a game to the home screen, and from the home screen out of the
        // app. The page decides (Cozy.back in app/cozy.js and app/home.js).
        getOnBackPressedDispatcher()
            .addCallback(
                this,
                new OnBackPressedCallback(true) {
                    @Override
                    public void handleOnBackPressed() {
                        if (getBridge() == null || getBridge().getWebView() == null) {
                            finish();
                            return;
                        }
                        getBridge()
                            .getWebView()
                            .evaluateJavascript("!!(window.Cozy && Cozy.back && Cozy.back())", (handled) -> {
                                if (!"true".equals(handled)) moveTaskToBack(true);
                            });
                    }
                }
            );
    }
}
