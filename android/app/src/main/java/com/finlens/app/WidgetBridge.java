package com.finlens.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridge extends Plugin {

    @PluginMethod
    public void updateWidgetSnapshot(PluginCall call) {
        String data = call.getString("snapshot");
        if (data != null) {
            SharedPreferences prefs = getContext().getSharedPreferences("FinLensWidgetPrefs", Context.MODE_PRIVATE);
            prefs.edit().putString("widget_snapshot", data).apply();

            // Broadcast intent to update all widgets
            Intent intent = new Intent("com.finlens.app.ACTION_UPDATE_WIDGETS");
            intent.setPackage(getContext().getPackageName());
            getContext().sendBroadcast(intent);

            call.resolve();
        } else {
            call.reject("Must provide snapshot data");
        }
    }
}
