package app.lifespan.simulator;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

// Remplace la MainActivity générée par « npx cap add android » (copiée par android-extra/patch-android.mjs).
// Enregistre le petit plugin local qui redessine le widget d'écran d'accueil.
public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LifespanWidgetPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
