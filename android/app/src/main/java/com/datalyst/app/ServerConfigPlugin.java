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
 * Self-hosted server address for the F-Droid build (docs/FDROID.md).
 *
 * The bundled setup page (www/index.html) asks for the address and calls set(); the web app's
 * Settings screen can call get()/clear() to change it later. Registered only in the fdroid
 * flavor, where MainActivity reads the saved origin as the Capacitor start URL. Nothing is sent
 * anywhere by this plugin: it only stores one URL in app-private SharedPreferences.
 */
@CapacitorPlugin(name = "ServerConfig")
public class ServerConfigPlugin extends Plugin {

    private static final String PREFS = "datalyst_server";
    private static final String KEY_URL = "url";

    /** The saved origin, or null when first-run setup has not completed. */
    public static String getSavedServer(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        return normalizeServerUrl(prefs.getString(KEY_URL, ""));
    }

    public static void clearSavedServer(Context context) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove(KEY_URL).apply();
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
        JSObject result = new JSObject();
        String saved = getSavedServer(getContext());
        result.put("url", saved == null ? "" : saved);
        call.resolve(result);
    }

    @PluginMethod
    public void set(PluginCall call) {
        String url = normalizeServerUrl(call.getString("url"));
        if (url == null) {
            call.reject("Enter a server address with http:// or https:// and no path, for example https://datalyst.example.com or http://192.168.1.20:3000");
            return;
        }
        getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_URL, url).apply();
        JSObject result = new JSObject();
        result.put("url", url);
        call.resolve(result);
        restartActivity();
    }

    @PluginMethod
    public void clear(PluginCall call) {
        clearSavedServer(getContext());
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
