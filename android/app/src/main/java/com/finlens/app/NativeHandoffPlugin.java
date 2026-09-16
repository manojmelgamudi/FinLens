package com.finlens.app;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.UUID;

@CapacitorPlugin(name = "NativeHandoff")
public class NativeHandoffPlugin extends Plugin {

    private static final String PREFS_NAME = "FinLensHandoffPrefs";
    private static final String KEY_ACTIONS = "pending_actions";

    public static void addAction(Context context, String source, String action, JSONObject payload) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        try {
            String actionsStr = prefs.getString(KEY_ACTIONS, "[]");
            JSONArray actions = new JSONArray(actionsStr);
            
            JSONObject newAction = new JSONObject();
            newAction.put("id", UUID.randomUUID().toString());
            newAction.put("source", source);
            newAction.put("action", action);
            if (payload != null) {
                newAction.put("payload", payload);
            }
            newAction.put("status", "pending");
            
            actions.put(newAction);
            prefs.edit().putString(KEY_ACTIONS, actions.toString()).apply();
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    @PluginMethod
    public void getPendingNativeActions(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        try {
            String actionsStr = prefs.getString(KEY_ACTIONS, "[]");
            com.getcapacitor.JSArray jsActions = new com.getcapacitor.JSArray(actionsStr);
            
            com.getcapacitor.JSObject result = new com.getcapacitor.JSObject();
            result.put("actions", jsActions);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Failed to get pending actions", e);
        }
    }

    @PluginMethod
    public void consumeNativeAction(PluginCall call) {
        String id = call.getString("id");
        updateActionStatus(id, "consumed");
        call.resolve();
    }

    @PluginMethod
    public void markNativeActionProcessing(PluginCall call) {
        String id = call.getString("id");
        updateActionStatus(id, "processing");
        call.resolve();
    }

    @PluginMethod
    public void clearConsumedNativeActions(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        try {
            String actionsStr = prefs.getString(KEY_ACTIONS, "[]");
            JSONArray actions = new JSONArray(actionsStr);
            JSONArray newActions = new JSONArray();
            
            for (int i = 0; i < actions.length(); i++) {
                JSONObject action = actions.getJSONObject(i);
                if (!"consumed".equals(action.optString("status"))) {
                    newActions.put(action);
                }
            }
            
            prefs.edit().putString(KEY_ACTIONS, newActions.toString()).apply();
            call.resolve();
        } catch (Exception e) {
            call.reject("Failed to clear consumed actions", e);
        }
    }

    private void updateActionStatus(String id, String status) {
        if (id == null) return;
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        try {
            String actionsStr = prefs.getString(KEY_ACTIONS, "[]");
            JSONArray actions = new JSONArray(actionsStr);
            boolean updated = false;
            
            for (int i = 0; i < actions.length(); i++) {
                JSONObject action = actions.getJSONObject(i);
                if (id.equals(action.optString("id"))) {
                    action.put("status", status);
                    updated = true;
                    break;
                }
            }
            
            if (updated) {
                prefs.edit().putString(KEY_ACTIONS, actions.toString()).apply();
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
    }
}
