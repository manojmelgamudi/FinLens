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

public class FinLensWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        updateAllWidgets(context, appWidgetManager, appWidgetIds);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if ("com.finlens.app.ACTION_UPDATE_WIDGETS".equals(intent.getAction())) {
            AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
            ComponentName thisWidget = new ComponentName(context, FinLensWidgetProvider.class);
            int[] appWidgetIds = appWidgetManager.getAppWidgetIds(thisWidget);
            updateAllWidgets(context, appWidgetManager, appWidgetIds);
        }
    }

    private void updateAllWidgets(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        SharedPreferences prefs = context.getSharedPreferences("FinLensWidgetPrefs", Context.MODE_PRIVATE);
        String dataStr = prefs.getString("widget_snapshot", null);

        for (int appWidgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_snapshot);

            if (dataStr != null) {
                try {
                    JSONObject snapshot = new JSONObject(dataStr);
                    JSONObject currency = snapshot.getJSONObject("currency");
                    String symbol = currency.getString("symbol");
                    
                    double balance = snapshot.getDouble("balance");
                    double monthlySpent = snapshot.getDouble("monthlyExpense");
                    double monthlyIncome = snapshot.optDouble("monthlyIncome", 0.0);

                    views.setTextViewText(R.id.text_balance, symbol + formatAmount(balance));
                    views.setTextViewText(R.id.text_monthly_spent, symbol + formatAmount(monthlySpent) + " spent");

                } catch (Exception e) {
                    views.setTextViewText(R.id.text_balance, "Error");
                    views.setTextViewText(R.id.text_monthly_spent, "Open FinLens to sync");
                }
            } else {
                views.setTextViewText(R.id.text_balance, "Open FinLens");
                views.setTextViewText(R.id.text_monthly_spent, "Tap to sync data");
            }

            // Launch app on tap
            Intent launchIntent = new Intent(context, MainActivity.class);
            launchIntent.setAction("com.finlens.app.WIDGET_ACTION_HOME");
            PendingIntent pendingLaunch = PendingIntent.getActivity(context, 0, launchIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            views.setOnClickPendingIntent(R.id.widget_snapshot_root, pendingLaunch);

            appWidgetManager.updateAppWidget(appWidgetId, views);
        }
    }

    private String formatAmount(double amount) {
        if (amount == (long) amount) {
            return String.format("%,d", (long)amount);
        } else {
            return String.format("%,.2f", amount);
        }
    }
}
