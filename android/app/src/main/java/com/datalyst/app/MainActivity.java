package com.datalyst.app;

import android.content.pm.ApplicationInfo;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.CapConfig;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    /** The free hosted app the open-source Android build starts on (docs/FDROID.md). */
    private static final String CLOUD_DASHBOARD_URL = "https://www.datalyst.one/dashboard";
    private static final String[] CLOUD_ALLOW_NAVIGATION = new String[] { "www.datalyst.one", "datalyst.one" };
    /** Read by the web app (src/lib/posthog.ts): the free-software build never sends analytics. */
    private static final String FDROID_USER_AGENT = "DatalystFDroid";

    private boolean dynamicServer;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        dynamicServer = getResources().getBoolean(R.bool.dynamic_server);
        registerPlugin(DatalystWidgetPlugin.class);
        if (dynamicServer) {
            registerPlugin(ServerConfigPlugin.class);
        }
        super.onCreate(savedInstanceState);
        WindowCompat.enableEdgeToEdge(getWindow());
        // One native inset owner protects the remote web app on older WebViews
        // that do not expose Android's safe-area values to CSS.
        View content = findViewById(android.R.id.content);
        ViewCompat.setOnApplyWindowInsetsListener(content, (view, insets) -> {
            Insets safe = insets.getInsets(WindowInsetsCompat.Type.systemBars()
                    | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
            return new WindowInsetsCompat.Builder(insets)
                    .setInsets(WindowInsetsCompat.Type.systemBars()
                            | WindowInsetsCompat.Type.displayCutout()
                            | WindowInsetsCompat.Type.ime(), Insets.NONE)
                    .build();
        });
        ViewCompat.requestApplyInsets(content);
    }

    /**
     * F-Droid flavor (`dynamic_server` true): open Datalyst Cloud (free) by default, or the
     * saved self-hosted origin when one was chosen in Settings. The setup screen is only shown
     * when the user asked for it (`ServerConfigPlugin.openSetup()`) or as the error fallback.
     * The Play flavor keeps the config in assets/capacitor.config.json unchanged.
     */
    @Override
    protected void load() {
        if (dynamicServer) {
            boolean debuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
            CapConfig.Builder builder = new CapConfig.Builder(this)
                    .setAndroidScheme("https")
                    // Match the config-file path: native Capacitor logs only on debug builds.
                    .setLoggingEnabled(debuggable)
                    .setAppendedUserAgentString(FDROID_USER_AGENT)
                    // A server that cannot be reached falls back to the setup screen, which
                    // offers both another address and the free Datalyst Cloud.
                    .setErrorPath("index.html")
                    .setPluginsConfiguration(readPluginConfig());

            boolean setupMode = ServerConfigPlugin.isSetupMode(this);
            String saved = setupMode ? null : ServerConfigPlugin.getSavedServer(this);
            if (setupMode) {
                // No server.url: Capacitor serves the bundled setup page (www/index.html).
            } else if (saved != null) {
                String host = Uri.parse(saved).getHost();
                if (host != null && host.startsWith("[") && host.endsWith("]")) {
                    host = host.substring(1, host.length() - 1);
                }
                builder.setServerUrl(saved);
                builder.setAllowNavigation(new String[] { host });
            } else {
                builder.setServerUrl(CLOUD_DASHBOARD_URL);
                builder.setAllowNavigation(CLOUD_ALLOW_NAVIGATION);
            }
            this.config = builder.create();
        }
        super.load();
    }

    /** The plugins block of capacitor.config.json, so LocalNotifications keeps its icon. */
    private JSONObject readPluginConfig() {
        try (InputStream input = getAssets().open("capacitor.config.json")) {
            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
            byte[] chunk = new byte[4096];
            int read;
            while ((read = input.read(chunk)) != -1) buffer.write(chunk, 0, read);
            JSONObject root = new JSONObject(buffer.toString(StandardCharsets.UTF_8.name()));
            JSONObject plugins = root.optJSONObject("plugins");
            return plugins != null ? plugins : new JSONObject();
        } catch (Exception ignored) {
            return new JSONObject();
        }
    }
}
