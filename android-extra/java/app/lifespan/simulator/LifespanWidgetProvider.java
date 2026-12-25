package app.lifespan.simulator;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import java.io.IOException;
import java.io.InputStream;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

// Widget d'écran d'accueil : portrait et barre de vie du monstre, 3 objectifs avec « Fait » et « Un peu ».
// Données écrites par l'app (health.js) via @capacitor/preferences : groupe « CapacitorStorage », clé « lifespan.widget » (JSON).
// Un toucher va dans la file « lifespan.widget.queue » (mêmes règles que queueToggle dans health.js) ; l'app la vide à l'ouverture.
public class LifespanWidgetProvider extends AppWidgetProvider {
    static final String PREFS = "CapacitorStorage";
    static final String KEY = "lifespan.widget";
    static final String QUEUE = "lifespan.widget.queue";
    static final String ACTION_MARK = "app.lifespan.simulator.WIDGET_MARK";
    static final int QUEUE_MAX = 30;
    static final int SMALL_BELOW_DP = 290;
    static final int PORTRAIT_PX = 192;
    private static final Object LOCK = new Object();
    private static final List<String> MONSTERS = Arrays.asList("brume", "golem", "hibou", "dragon", "sirop", "tempete", "ombre", "pieuvre", "rouille", "voleur");
    private static final int[] ROWS = { R.id.lw_row1, R.id.lw_row2, R.id.lw_row3 };
    private static final int[] GOALS = { R.id.lw_g1, R.id.lw_g2, R.id.lw_g3 };
    private static final int[] DONE = { R.id.lw_done1, R.id.lw_done2, R.id.lw_done3 };
    private static final int[] SOME = { R.id.lw_some1, R.id.lw_some2, R.id.lw_some3 };

    // Récepteur non exporté (manifeste) : seuls le système et nos PendingIntent explicites l'atteignent
    @Override
    public void onReceive(Context context, Intent intent) {
        if (!ACTION_MARK.equals(intent.getAction())) {
            super.onReceive(context, intent);
            return;
        }
        String key = intent.getStringExtra("key");
        int grade = intent.getIntExtra("grade", 0);
        if (key == null || grade < 1 || grade > 3) return;
        JSONObject data = readData(context);
        toggle(context, today(), key, grade, data.optString("pid", ""));
        updateAll(context);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) update(context, manager, id);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        update(context, manager, id);
    }

    public static void updateAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, LifespanWidgetProvider.class));
        for (int id : ids) update(context, manager, id);
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static String today() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    private static JSONObject readData(Context context) {
        try {
            return new JSONObject(prefs(context).getString(KEY, "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    static JSONArray readQueue(Context context) {
        synchronized (LOCK) {
            try {
                return new JSONArray(prefs(context).getString(QUEUE, "[]"));
            } catch (Exception e) {
                return new JSONArray();
            }
        }
    }

    private static void writeQueue(Context context, JSONArray queue) {
        prefs(context).edit().putString(QUEUE, queue.toString()).commit();
    }

    private static boolean sameSlot(JSONObject a, JSONObject b) {
        return a.optString("day").equals(b.optString("day")) && a.optString("key").equals(b.optString("key"))
            && a.optString("pid").equals(b.optString("pid"));
    }

    // Même gradation : annule. Plus forte : remplace. Plus faible : ignorée. 30 entrées au plus.
    static void toggle(Context context, String day, String key, int grade, String pid) {
        synchronized (LOCK) {
            try {
                JSONObject entry = new JSONObject().put("day", day).put("key", key).put("grade", grade)
                    .put("at", System.currentTimeMillis()).put("pid", pid);
                JSONArray queue = readQueue(context);
                JSONArray rest = new JSONArray();
                int old = 0;
                for (int i = 0; i < queue.length(); i++) {
                    JSONObject e = queue.optJSONObject(i);
                    if (e == null) continue;
                    if (sameSlot(e, entry)) old = Math.max(old, e.optInt("grade"));
                    else rest.put(e);
                }
                if (old > grade) return;
                if (old < grade) rest.put(entry);
                while (rest.length() > QUEUE_MAX) rest.remove(0);
                writeQueue(context, rest);
            } catch (JSONException e) {
                // Entrée impossible à écrire : la file reste telle quelle
            }
        }
    }

    // Retire uniquement les entrées identiques à celles que l'app a traitées : un toucher plus récent reste
    static void ack(Context context, String entries) {
        synchronized (LOCK) {
            try {
                JSONArray done = new JSONArray(entries);
                JSONArray queue = readQueue(context);
                JSONArray rest = new JSONArray();
                for (int i = 0; i < queue.length(); i++) {
                    JSONObject e = queue.optJSONObject(i);
                    if (e == null) continue;
                    boolean found = false;
                    for (int j = 0; j < done.length() && !found; j++) {
                        JSONObject d = done.optJSONObject(j);
                        found = d != null && sameSlot(e, d) && e.optInt("grade") == d.optInt("grade") && e.optLong("at") == d.optLong("at");
                    }
                    if (!found) rest.put(e);
                }
                writeQueue(context, rest);
            } catch (JSONException e) {
                // Liste illisible : rien n'est retiré
            }
        }
    }

    private static int queued(JSONArray queue, String day, String key, String pid) {
        int grade = 0;
        for (int i = 0; i < queue.length(); i++) {
            JSONObject e = queue.optJSONObject(i);
            if (e != null && day.equals(e.optString("day")) && key.equals(e.optString("key")) && pid.equals(e.optString("pid"))) {
                grade = Math.max(grade, e.optInt("grade"));
            }
        }
        return grade;
    }

    // Dégâts des touchers d'un jour différent de celui des données, pas encore appliqués par l'app
    private static int otherDaysDamage(JSONArray queue, String key, String pid, String today, String dataDay, int[] dmg) {
        int sum = 0;
        long limit = System.currentTimeMillis() - 48L * 3600L * 1000L;
        for (int i = 0; i < queue.length(); i++) {
            JSONObject e = queue.optJSONObject(i);
            if (e == null || e.optLong("at") < limit || !key.equals(e.optString("key")) || !pid.equals(e.optString("pid"))) continue;
            String day = e.optString("day");
            if (!day.equals(today) && !day.equals(dataDay)) sum += dmg[clamp(e.optInt("grade"))];
        }
        return sum;
    }

    private static int clamp(int grade) {
        return Math.max(0, Math.min(3, grade));
    }

    // Affiche du monstre lue dans les assets de l'app, décodée en petit ; null si absente (icône neutre)
    private static Bitmap portrait(Context context, String mon) {
        if (!MONSTERS.contains(mon)) return null;
        String path = "public/assets/film/mon-" + mon + "-rencontre.webp";
        try {
            BitmapFactory.Options options = new BitmapFactory.Options();
            options.inJustDecodeBounds = true;
            try (InputStream in = context.getAssets().open(path)) {
                BitmapFactory.decodeStream(in, null, options);
            }
            int side = Math.min(options.outWidth, options.outHeight);
            options.inSampleSize = 1;
            while (side / (options.inSampleSize * 2) >= PORTRAIT_PX) options.inSampleSize *= 2;
            options.inJustDecodeBounds = false;
            Bitmap full;
            try (InputStream in = context.getAssets().open(path)) {
                full = BitmapFactory.decodeStream(in, null, options);
            }
            if (full == null) return null;
            int crop = Math.min(full.getWidth(), full.getHeight());
            Bitmap square = Bitmap.createBitmap(full, (full.getWidth() - crop) / 2, (full.getHeight() - crop) / 2, crop, crop);
            return crop > PORTRAIT_PX ? Bitmap.createScaledBitmap(square, PORTRAIT_PX, PORTRAIT_PX, true) : square;
        } catch (IOException e) {
            return null;
        }
    }

    // Toucher un bouton : diffusion immuable vers ce récepteur, un code de requête par objectif et par bouton
    private static PendingIntent mark(Context context, int slot, int button, String key, int grade) {
        Intent intent = new Intent(context, LifespanWidgetProvider.class);
        intent.setAction(ACTION_MARK);
        intent.putExtra("key", key);
        intent.putExtra("grade", grade);
        return PendingIntent.getBroadcast(context, 100 + slot * 2 + button, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void update(Context context, AppWidgetManager manager, int id) {
        int width = manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
        boolean small = width > 0 && width < SMALL_BELOW_DP;
        RemoteViews views = new RemoteViews(context.getPackageName(), small ? R.layout.lifespan_widget_small : R.layout.lifespan_widget);

        JSONObject data = readData(context);
        JSONArray queue = readQueue(context);
        JSONObject l = data.optJSONObject("labels");
        if (l == null) l = new JSONObject();
        String lDone = l.optString("done", "Fait");
        String lSome = l.optString("some", "Un peu");
        String lOpen = l.optString("open", "Ouvre l'app pour tes objectifs du jour");
        String lMarked = l.optString("marked", "choisi");
        String lUndo = l.optString("undo", "toucher pour annuler");
        String lPortrait = l.optString("portrait", "Portrait du monstre");
        String today = today();
        String dataDay = data.optString("day", "");
        // Données d'un autre jour : rien n'est encore coché aujourd'hui
        boolean current = today.equals(dataDay);
        String pid = data.optString("pid", "");
        JSONObject hunt = data.optJSONObject("hunt");
        JSONArray goals = data.optJSONArray("goals");
        int count = goals == null ? 0 : Math.min(3, goals.length());

        int damage = 0;
        boolean estimated = false;
        for (int i = 0; i < 3; i++) {
            JSONObject g = i < count ? goals.optJSONObject(i) : null;
            views.setViewVisibility(ROWS[i], g == null ? View.GONE : View.VISIBLE);
            if (g == null) continue;
            String key = g.optString("key");
            String label = g.optString("label");
            int[] dmg = new int[4];
            JSONArray d = g.optJSONArray("dmg");
            for (int n = 0; d != null && n < 4; n++) dmg[n] = d.optInt(n);
            int base = current ? clamp(g.optInt("grade")) : 0;
            int waiting = clamp(queued(queue, today, key, pid));
            int grade = Math.max(base, waiting);
            int extra = dmg[grade] - dmg[base] + otherDaysDamage(queue, key, pid, today, dataDay, dmg);
            // Un toucher du jour des données, resté en file après minuit, compte aussi
            if (!current) extra += Math.max(0, dmg[clamp(queued(queue, dataDay, key, pid))] - dmg[clamp(g.optInt("grade"))]);
            damage += extra;
            estimated |= extra > 0;

            views.setTextViewText(GOALS[i], label);
            button(context, views, DONE[i], lDone, label, grade == 3, waiting == 3 && base < 3, lMarked, lUndo);
            button(context, views, SOME[i], lSome, label, grade == 1 || grade == 2, waiting > base && waiting < 3, lMarked, lUndo);
            views.setOnClickPendingIntent(DONE[i], mark(context, i, 0, key, 3));
            views.setOnClickPendingIntent(SOME[i], mark(context, i, 1, key, 1));
        }

        String name = l.optString("choose", "Choisis ton but");
        String line = "";
        Bitmap bitmap = null;
        if (hunt != null) {
            int max = Math.max(1, hunt.optInt("max", 1));
            int hp = Math.max(0, Math.min(max, hunt.optInt("hp") - damage));
            name = hunt.optString("name");
            line = hp == 0 ? l.optString("win", "Victoire : ouvre Lifespan")
                : l.optString("hp", "Vie") + " " + hp + " / " + max + (estimated ? " (" + l.optString("estimate", "estimation") + ")" : "");
            views.setProgressBar(R.id.lw_hpbar, max, hp, false);
            bitmap = portrait(context, hunt.optString("mon"));
        }
        views.setViewVisibility(R.id.lw_hpbar, hunt == null ? View.GONE : View.VISIBLE);
        views.setViewVisibility(R.id.lw_hp, hunt == null ? View.GONE : View.VISIBLE);
        views.setTextViewText(R.id.lw_name, name);
        views.setTextViewText(R.id.lw_hp, line);
        int streak = data.optInt("streak", 0);
        views.setViewVisibility(R.id.lw_streak, streak > 0 ? View.VISIBLE : View.GONE);
        if (streak > 0) views.setTextViewText(R.id.lw_streak, "\uD83D\uDD25 " + streak + " j");
        if (bitmap != null) views.setImageViewBitmap(R.id.lw_portrait, bitmap);
        else views.setImageViewResource(R.id.lw_portrait, R.drawable.lifespan_widget_mon);
        views.setContentDescription(R.id.lw_portrait, lPortrait + " : " + name);
        views.setContentDescription(R.id.lw_hpbar, line);
        views.setViewVisibility(R.id.lw_empty, count == 0 ? View.VISIBLE : View.GONE);
        views.setTextViewText(R.id.lw_empty, lOpen);

        Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (launch == null) launch = new Intent(context, MainActivity.class);
        launch.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(context, 0, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        views.setOnClickPendingIntent(R.id.lw_root, pi);
        manager.updateAppWidget(id, views);
    }

    private static void button(Context context, RemoteViews views, int view, String text, String goal, boolean on, boolean undo, String lMarked, String lUndo) {
        views.setTextViewText(view, text);
        views.setInt(view, "setBackgroundResource", on ? R.drawable.lifespan_widget_btn_on : R.drawable.lifespan_widget_btn);
        views.setContentDescription(view, text + " : " + goal + (on ? ", " + lMarked : "") + (undo ? ", " + lUndo : ""));
    }
}
