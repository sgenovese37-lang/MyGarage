package it.mygarage.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.widget.RemoteViews;
import java.util.Calendar;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Widget della schermata Home: la prossima scadenza aperta con i giorni mancanti.
 * I dati arrivano dall'app tramite HomeWidgetPlugin e sono salvati nelle preferenze;
 * i giorni vengono ricalcolati a ogni aggiornamento (almeno una volta l'ora).
 */
public class NextDeadlineWidget extends AppWidgetProvider {

    static final String PREFS = "mygarage_widget";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) manager.updateAppWidget(id, build(context));
    }

    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, NextDeadlineWidget.class));
        for (int id : ids) manager.updateAppWidget(id, build(context));
    }

    /** Giorni dalla data odierna alla data ISO (aaaa-mm-gg) */
    static long daysUntil(String iso) {
        String[] p = iso.split("-");
        Calendar target = Calendar.getInstance(TimeZone.getTimeZone("UTC"));
        target.clear();
        target.set(Integer.parseInt(p[0]), Integer.parseInt(p[1]) - 1, Integer.parseInt(p[2]));
        Calendar now = Calendar.getInstance();
        Calendar today = Calendar.getInstance(TimeZone.getTimeZone("UTC"));
        today.clear();
        today.set(now.get(Calendar.YEAR), now.get(Calendar.MONTH), now.get(Calendar.DAY_OF_MONTH));
        return Math.round((target.getTimeInMillis() - today.getTimeInMillis()) / 86400000.0);
    }

    static String formatDate(String iso) {
        String[] p = iso.split("-");
        return p[2] + "/" + p[1] + "/" + p[0];
    }

    static RemoteViews build(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_next);

        Intent open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        views.setOnClickPendingIntent(R.id.widget_root, pi);

        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (!prefs.getBoolean("enabled", false)) {
            views.setTextViewText(R.id.widget_label, "MyGarage");
            views.setTextViewText(R.id.widget_title, "Widget disattivato");
            views.setTextViewText(R.id.widget_subtitle, "Attivalo da Dati nell'app");
            views.setTextViewText(R.id.widget_days, "");
            return views;
        }

        try {
            JSONArray items = new JSONArray(prefs.getString("items", "[]"));
            for (int i = 0; i < items.length(); i++) {
                JSONObject item = items.getJSONObject(i);
                String date = item.getString("date");
                long days = daysUntil(date);
                views.setTextViewText(R.id.widget_label, items.length() > 1 ? "Prossima scadenza · altre " + (items.length() - 1) : "Prossima scadenza");
                views.setTextViewText(R.id.widget_title, item.getString("title"));
                views.setTextViewText(R.id.widget_subtitle, item.optString("vehicle", "") + " · " + formatDate(date));
                String label;
                int color;
                if (days < 0) {
                    label = "Scaduta\nda " + (-days) + " g";
                    color = Color.parseColor("#FF5A5A");
                } else if (days == 0) {
                    label = "Oggi";
                    color = Color.parseColor("#FF5A5A");
                } else if (days == 1) {
                    label = "Domani";
                    color = Color.parseColor(prefs.getString("accent", "#FF6A3D"));
                } else {
                    label = "Tra\n" + days + " g";
                    color = days <= 15 ? Color.parseColor(prefs.getString("accent", "#FF6A3D")) : Color.parseColor("#C9CED6");
                }
                views.setTextViewText(R.id.widget_days, label);
                views.setTextColor(R.id.widget_days, color);
                return views;
            }
        } catch (Exception ignored) {
            // dati non leggibili: mostra il messaggio predefinito
        }
        views.setTextViewText(R.id.widget_label, "MyGarage");
        views.setTextViewText(R.id.widget_title, "Nessuna scadenza");
        views.setTextViewText(R.id.widget_subtitle, "Tutto in regola!");
        views.setTextViewText(R.id.widget_days, "✓");
        views.setTextColor(R.id.widget_days, Color.parseColor("#4CC25D"));
        return views;
    }
}
