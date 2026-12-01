package it.mygarage.app;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.os.Build;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Collegamento tra l'app e il widget della schermata Home. Lato JavaScript: src/widget.ts */
@CapacitorPlugin(name = "HomeWidget")
public class HomeWidgetPlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        boolean enabled = call.getBoolean("enabled", false);
        JSArray items = call.getArray("items", new JSArray());
        String accent = call.getString("accent", "#FF6A3D");
        getContext()
            .getSharedPreferences(NextDeadlineWidget.PREFS, Context.MODE_PRIVATE)
            .edit()
            .putBoolean("enabled", enabled)
            .putString("items", items.toString())
            .putString("accent", accent)
            .apply();
        NextDeadlineWidget.refreshAll(getContext());
        call.resolve();
    }

    /** Quanti widget sono sulla schermata Home e se si può chiedere di aggiungerne uno */
    @PluginMethod
    public void status(PluginCall call) {
        AppWidgetManager manager = AppWidgetManager.getInstance(getContext());
        int count = manager.getAppWidgetIds(new ComponentName(getContext(), NextDeadlineWidget.class)).length;
        boolean canPin = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && manager.isRequestPinAppWidgetSupported();
        JSObject ret = new JSObject();
        ret.put("count", count);
        ret.put("canPin", canPin);
        call.resolve(ret);
    }

    /** Chiede al launcher di aggiungere il widget (Android 8+) */
    @PluginMethod
    public void requestPin(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            call.reject("Non supportato su questa versione di Android");
            return;
        }
        AppWidgetManager manager = AppWidgetManager.getInstance(getContext());
        if (!manager.isRequestPinAppWidgetSupported()) {
            call.reject("La schermata Home non permette di aggiungere widget dalle app");
            return;
        }
        boolean ok = manager.requestPinAppWidget(new ComponentName(getContext(), NextDeadlineWidget.class), null, null);
        JSObject ret = new JSObject();
        ret.put("requested", ok);
        call.resolve(ret);
    }
}
