package app.lifespan.simulator;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Appelé par app/js/app/health.js : redessine le widget, lit la file des touchers, retire les entrées traitées.
@CapacitorPlugin(name = "LifespanWidget")
public class LifespanWidgetPlugin extends Plugin {
    @PluginMethod
    public void refresh(PluginCall call) {
        LifespanWidgetProvider.updateAll(getContext());
        call.resolve();
    }

    @PluginMethod
    public void peek(PluginCall call) {
        JSObject out = new JSObject();
        out.put("queue", LifespanWidgetProvider.readQueue(getContext()).toString());
        call.resolve(out);
    }

    @PluginMethod
    public void ack(PluginCall call) {
        LifespanWidgetProvider.ack(getContext(), call.getString("entries", "[]"));
        call.resolve();
    }
}
