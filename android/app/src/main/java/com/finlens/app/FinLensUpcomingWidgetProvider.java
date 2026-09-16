package com.finlens.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

public class FinLensUpcomingWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        updateAllWidgets(context, appWidgetManager, appWidgetIds);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if ("com.finlens.app.ACTION_UPDATE_WIDGETS".equals(intent.getAction())) {
            AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
            ComponentName thisWidget = new ComponentName(context, FinLensUpcomingWidgetProvider.class);
            int[] appWidgetIds = appWidgetManager.getAppWidgetIds(thisWidget);
            updateAllWidgets(context, appWidgetManager, appWidgetIds);
        }
    }

    private void updateAllWidgets(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        SharedPreferences prefs = context.getSharedPreferences("FinLensWidgetPrefs", Context.MODE_PRIVATE);
        String dataStr = prefs.getString("widget_snapshot", null);

        for (int appWidgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_upcoming);
            views.removeAllViews(R.id.upcoming_list_container);

            boolean hasItems = false;

            if (dataStr != null) {
                try {
                    JSONObject snapshot = new JSONObject(dataStr);
                    JSONObject currency = snapshot.getJSONObject("currency");
                    String symbol = currency.getString("symbol");
                    
                    JSONArray upcoming = snapshot.optJSONArray("upcomingPayments");
                    
                    if (upcoming != null && upcoming.length() > 0) {
                        hasItems = true;
                        views.setViewVisibility(R.id.upcoming_empty, View.GONE);
                        views.setViewVisibility(R.id.upcoming_list_container, View.VISIBLE);
                        
                        int maxItems = Math.min(upcoming.length(), 3);
                        for (int i = 0; i < maxItems; i++) {
                            JSONObject item = upcoming.getJSONObject(i);
                            RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.widget_upcoming_item);
                            String titleLower = item.getString("title").toLowerCase();
                            int iconRes = R.drawable.ic_widget_transaction;
                            if (titleLower.contains("food") || titleLower.contains("restaurant") || titleLower.contains("dining") || titleLower.contains("zomato") || titleLower.contains("swiggy")) {
                                iconRes = R.drawable.ic_widget_food;
                            }
                            row.setImageViewResource(R.id.upcoming_icon, iconRes);
                            
                            row.setTextViewText(R.id.upcoming_title, item.getString("title"));
                            row.setTextViewText(R.id.upcoming_date, item.getString("dateText"));
                            row.setTextViewText(R.id.upcoming_amount, symbol + formatAmount(item.getDouble("amount")));
                            
                            String destination = "/recurring";
                            if (item.has("id") && !item.isNull("id")) {
                                destination = "/recurring/" + item.getString("id");
                            }
                            row.setOnClickPendingIntent(R.id.upcoming_item_root, getRoutePendingIntent(context, destination, 200 + i));
                            
                            views.addView(R.id.upcoming_list_container, row);
                        }
                        
                        if (upcoming.length() > 3) {
                            views.setViewVisibility(R.id.upcoming_footer_container, View.VISIBLE);
                            int remaining = upcoming.length() - 3;
                            views.setTextViewText(R.id.upcoming_footer_text, "+" + remaining + " more payments");
                            views.setOnClickPendingIntent(R.id.upcoming_footer_container, getRoutePendingIntent(context, "/recurring", 299));
                        } else {
                            views.setViewVisibility(R.id.upcoming_footer_container, View.GONE);
                        }
                    }
                } catch (Exception e) {
                    e.printStackTrace();
                }
            }

            if (!hasItems) {
                views.setViewVisibility(R.id.upcoming_empty, View.VISIBLE);
                views.setViewVisibility(R.id.upcoming_list_container, View.GONE);
                views.setViewVisibility(R.id.upcoming_footer_container, View.GONE);
            }

            views.setOnClickPendingIntent(R.id.widget_upcoming_root, getPendingIntent(context, "com.finlens.app.WIDGET_ACTION_UPCOMING_PAYMENTS", 200));

            appWidgetManager.updateAppWidget(appWidgetId, views);
        }
    }

    private PendingIntent getPendingIntent(Context context, String action, int requestCode) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction(action);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(context, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private PendingIntent getRoutePendingIntent(Context context, String destination, int requestCode) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction("com.finlens.app.WIDGET_ACTION_ROUTE");
        intent.putExtra("destination", destination);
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
