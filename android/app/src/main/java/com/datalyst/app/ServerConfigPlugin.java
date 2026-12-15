package com.datalyst.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;

/**
 * Server choice for the F-Droid build (docs/FDROID.md).
 *
 * With nothing saved the app opens the free Datalyst Cloud. A self-hosted origin saved here
 * overrides that; `openSetup()` shows the bundled setup page (www/index.html) so the user can
 * enter or change an address, and `clear()` goes back to Cloud. The web app's Settings screen
 * uses get()/openSetup()/clear() through `ServerConfigCard`. Nothing is sent anywhere by this
 * plugin: it only stores one URL and a setup flag in app-private SharedPreferences.
 */
@CapacitorPlugin(name = "ServerConfig")
public class ServerConfigPlugin extends Plugin {

    private static final String PREFS = "datalyst_server";
    private static final String KEY_URL = "url";
    private static final String KEY_SETUP = "setup";

    /** The saved custom origin, or null when the app should use Datalyst Cloud. */
    public static String getSavedServer(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        return normalizeServerUrl(prefs.getString(KEY_URL, ""));
    }

    /** True while the bundled setup page should be shown instead of Cloud or a saved server. */
    public static boolean isSetupMode(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_SETUP, false);
    }

    /**
     * Accepts only an http(s) origin: scheme, host and optional port. No credentials, path,
     * query or fragment, so the saved value cannot smuggle a different page or userinfo.
     */
    public static String normalizeServerUrl(String raw) {
        if (raw == null) return null;
        String text = raw.trim();
        if (text.isEmpty() || text.length() > 2048) return null;
        Uri uri = Uri.parse(text);
        String scheme = uri.getScheme();
        String host = uri.getHost();
        if (scheme == null || host == null || host.isEmpty()) return null;
        scheme = scheme.toLowerCase(Locale.ROOT);
        if (!scheme.equals("http") && !scheme.equals("https")) return null;
        if (uri.getUserInfo() != null) return null;
        String path = uri.getPath();
        boolean hasPath = path != null && !path.isEmpty() && !path.equals("/");
        if (hasPath || uri.getQuery() != null || uri.getFragment() != null) return null;

        String normalizedHost = host.toLowerCase(Locale.ROOT);
        StringBuilder origin = new StringBuilder(scheme).append("://");
        if (normalizedHost.startsWith("[")) {
            origin.append(normalizedHost);
        } else if (normalizedHost.contains(":")) {
            origin.append('[').append(normalizedHost).append(']');
        } else {
            origin.append(normalizedHost);
        }
        if (uri.getPort() != -1) origin.append(':').append(uri.getPort());
        return origin.toString();
    }

    @PluginMethod
    public void get(PluginCall call) {
        String saved = getSavedServer(getContext());
        JSObject result = new JSObject();
        result.put("url", saved == null ? "" : saved);
        result.put("custom", saved != null);
        result.put("setup", isSetupMode(getContext()));
        call.resolve(result);
    }

    /** Connect to a self-hosted server (from the setup page). */
    @PluginMethod
    public void set(PluginCall call) {
        String url = normalizeServerUrl(call.getString("url"));
        if (url == null) {
            call.reject("Enter a server address with http:// or https:// and no path, for example https://datalyst.example.com or http://192.168.1.20:3000");
            return;
        }
        getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putString(KEY_URL, url)
                .putBoolean(KEY_SETUP, false)
                .apply();
        JSObject result = new JSObject();
        result.put("url", url);
        call.resolve(result);
        restartActivity();
    }

    /** Back to the free Datalyst Cloud; forgets the custom server and closes setup. */
    @PluginMethod
    public void clear(PluginCall call) {
        getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .remove(KEY_URL)
                .putBoolean(KEY_SETUP, false)
                .apply();
        call.resolve();
        restartActivity();
    }

    /** Show the bundled setup page (Settings -> Server -> Use my own server / Change server). */
    @PluginMethod
    public void openSetup(PluginCall call) {
        getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putBoolean(KEY_SETUP, true)
                .apply();
        call.resolve();
        restartActivity();
    }

    private void restartActivity() {
        if (getActivity() == null) return;
        getActivity().runOnUiThread(() -> {
            if (getActivity() != null) getActivity().recreate();
        });
    }
}
