package com.finlens.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.widget.RemoteViews;
import org.json.JSONObject;

public class FinLensQuickAddWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        updateAllWidgets(context, appWidgetManager, appWidgetIds);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if ("com.finlens.app.ACTION_UPDATE_WIDGETS".equals(intent.getAction())) {
            AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
            ComponentName thisWidget = new ComponentName(context, FinLensQuickAddWidgetProvider.class);
            int[] appWidgetIds = appWidgetManager.getAppWidgetIds(thisWidget);
            updateAllWidgets(context, appWidgetManager, appWidgetIds);
        }
    }

    private void updateAllWidgets(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        SharedPreferences prefs = context.getSharedPreferences("FinLensWidgetPrefs", Context.MODE_PRIVATE);
        String dataStr = prefs.getString("widget_snapshot", null);

        for (int appWidgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_quick_add);

            if (dataStr != null) {
                try {
                    JSONObject snapshot = new JSONObject(dataStr);
                    JSONObject currency = snapshot.getJSONObject("currency");
                    String symbol = currency.getString("symbol");
                    double balance = snapshot.getDouble("balance");

                    views.setTextViewText(R.id.text_balance, symbol + formatAmount(balance));
                } catch (Exception e) {
                    views.setTextViewText(R.id.text_balance, "-");
                }
            } else {
                views.setTextViewText(R.id.text_balance, "-");
            }

            views.setOnClickPendingIntent(R.id.btn_expense, getPendingIntent(context, "com.finlens.app.WIDGET_ACTION_ADD_EXPENSE", 101));
            views.setOnClickPendingIntent(R.id.btn_income, getPendingIntent(context, "com.finlens.app.WIDGET_ACTION_ADD_INCOME", 102));
            views.setOnClickPendingIntent(R.id.btn_scan, getPendingIntent(context, "com.finlens.app.WIDGET_ACTION_SCAN_RECEIPT", 103));
            views.setOnClickPendingIntent(R.id.btn_home, getPendingIntent(context, "com.finlens.app.WIDGET_ACTION_HOME", 104));

            appWidgetManager.updateAppWidget(appWidgetId, views);
        }
    }

    private PendingIntent getPendingIntent(Context context, String action, int requestCode) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction(action);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(context, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private String formatAmount(double amount) {
        if (amount == (long) amount) {
            return String.format("%,d", (long)amount);
        } else {
            return String.format("%,.2f", amount);
        }
    }
}
