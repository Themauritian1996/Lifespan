package app.lifespan.simulator;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import org.json.JSONObject;

// Widget d'écran d'accueil : série, missions du jour (barre), prochain objectif, actions d'aventure, gels.
// Données écrites par l'app (health.js) via @capacitor/preferences : groupe « CapacitorStorage », clé « lifespan.widget » (JSON).
public class LifespanWidgetProvider extends AppWidgetProvider {
    static final String PREFS = "CapacitorStorage";
    static final String KEY = "lifespan.widget";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) update(context, manager, id);
    }

    public static void updateAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, LifespanWidgetProvider.class));
        for (int id : ids) update(context, manager, id);
    }

    static void update(Context context, AppWidgetManager manager, int id) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.lifespan_widget);
        int streak = 0, done = 0, total = 0, freezes = 0, adv = 0, pct = 0;
        String next = "", lNext = "Ensuite", lAdv = "actions d'aventure", lAll = "Tout est fait pour aujourd'hui", lOpen = "Ouvre l'app pour tes objectifs du jour";
        boolean current = false;
        String lStreak = "jours de série", lMissions = "missions", lFreezes = "gels";
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String raw = prefs.getString(KEY, null);
            if (raw != null) {
                JSONObject o = new JSONObject(raw);
                streak = o.optInt("streak", 0);
                total = o.optInt("total", 0);
                freezes = o.optInt("freezes", 0);
                String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
                // Données d'un autre jour : rien n'est encore coché aujourd'hui
                current = today.equals(o.optString("day", ""));
                done = current ? o.optInt("done", 0) : 0;
                pct = current ? o.optInt("pct", 0) : 0;
                next = current ? o.optString("next", "") : "";
                adv = o.optInt("adv", 0);
                JSONObject l = o.optJSONObject("labels");
                if (l != null) {
                    lStreak = l.optString("streak", lStreak);
                    lMissions = l.optString("missions", lMissions);
                    lFreezes = l.optString("freezes", lFreezes);
                    lNext = l.optString("next", lNext);
                    lAdv = l.optString("adv", lAdv);
                    lAll = l.optString("all", lAll);
                    lOpen = l.optString("open", lOpen);
                }
            }
        } catch (Exception e) {
            // Données absentes ou illisibles : valeurs par défaut
        }
        views.setTextViewText(R.id.lw_streak, "\uD83D\uDD25 " + streak);
        views.setTextViewText(R.id.lw_streak_label, lStreak);
        views.setTextViewText(R.id.lw_missions, done + " / " + total + " " + lMissions);
        views.setTextViewText(R.id.lw_freezes, "\u2744 " + freezes + " " + lFreezes);
        views.setProgressBar(R.id.lw_progress, 100, pct, false);
        String line = !current ? lOpen : next.length() > 0 ? lNext + " : " + next : total > 0 && done >= total ? lAll : lOpen;
        views.setTextViewText(R.id.lw_next, line);
        views.setTextViewText(R.id.lw_adv, "\u2694 " + adv + " " + lAdv);
        views.setViewVisibility(R.id.lw_adv, adv > 0 ? View.VISIBLE : View.GONE);
        views.setContentDescription(R.id.lw_root, "Lifespan : " + streak + " " + lStreak + ", " + done + " / " + total + " " + lMissions + ", " + line + (adv > 0 ? ", " + adv + " " + lAdv : "") + ", " + freezes + " " + lFreezes);

        Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (launch == null) launch = new Intent(context, MainActivity.class);
        launch.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(context, 0, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        views.setOnClickPendingIntent(R.id.lw_root, pi);
        manager.updateAppWidget(id, views);
    }
}
