package app.lifespan.simulator;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Appelé par app/js/app/health.js après l'écriture des données du widget (préférences « lifespan.widget »).
@CapacitorPlugin(name = "LifespanWidget")
public class LifespanWidgetPlugin extends Plugin {
    @PluginMethod
    public void refresh(PluginCall call) {
        LifespanWidgetProvider.updateAll(getContext());
        call.resolve();
    }
}
