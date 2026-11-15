package com.finlens.app;

import com.getcapacitor.BridgeActivity;

import android.content.Intent;
import android.os.Bundle;
import org.json.JSONObject;

import android.net.Uri;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.FileOutputStream;
import java.io.File;
import java.util.ArrayList;
import java.util.UUID;
import org.json.JSONArray;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WidgetBridge.class);
        registerPlugin(NativeHandoffPlugin.class);
        registerPlugin(FinLensBiometricPlugin.class);
        super.onCreate(savedInstanceState);
        handleIntent(getIntent());
    }

    @Override
    public void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntent(intent);
    }

    private void handleIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (action == null) return;

        if (Intent.ACTION_SEND.equals(action) && intent.getType() != null) {
            handleSendIntent(intent);
            intent.setAction(Intent.ACTION_MAIN);
        } else if (Intent.ACTION_SEND_MULTIPLE.equals(action) && intent.getType() != null) {
            handleSendMultipleIntent(intent);
            intent.setAction(Intent.ACTION_MAIN);
        } else if (action.startsWith("com.finlens.app.WIDGET_ACTION_")) {
            String nativeAction = null;
            String source = "shortcut";
            JSONObject payload = null;

            switch (action) {
                case "com.finlens.app.WIDGET_ACTION_ADD_EXPENSE":
                    nativeAction = "add-expense";
                    break;
                case "com.finlens.app.WIDGET_ACTION_ADD_INCOME":
                    nativeAction = "add-income";
                    break;
                case "com.finlens.app.WIDGET_ACTION_SCAN_RECEIPT":
                    nativeAction = "open-ai-import-camera";
                    break;
                case "com.finlens.app.WIDGET_ACTION_AI_IMPORT":
                    nativeAction = "open-ai-import";
                    break;
                case "com.finlens.app.WIDGET_ACTION_UPCOMING_PAYMENTS":
                    nativeAction = "open-upcoming-payments";
                    break;
                case "com.finlens.app.WIDGET_ACTION_HOME":
                    nativeAction = "open-app";
                    break;
                case "com.finlens.app.WIDGET_ACTION_ROUTE":
                    source = "deep-link";
                    nativeAction = "route";
                    String dest = intent.getStringExtra("destination");
                    if (dest != null) {
                        try {
                            payload = new JSONObject();
                            payload.put("destination", dest);
                        } catch (Exception ignored) {}
                    }
                    break;
            }
            if (nativeAction != null) {
                NativeHandoffPlugin.addAction(this, source, nativeAction, payload);
                // Remove the action from the intent so it doesn't get processed again on rotation
                intent.setAction(Intent.ACTION_MAIN);
            }
        }
    }

    private void handleSendIntent(Intent intent) {
        try {
            Uri imageUri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (imageUri != null) {
                String path = copyUriToCache(imageUri);
                if (path != null) {
                    JSONObject payload = new JSONObject();
                    payload.put("path", path);
                    NativeHandoffPlugin.addAction(this, "share", "import_receipt", payload);
                } else {
                    JSONObject payload = new JSONObject();
                    payload.put("error", "Failed to copy URI to cache");
                    NativeHandoffPlugin.addAction(this, "share", "error", payload);
                }
            } else {
                String sharedText = intent.getStringExtra(Intent.EXTRA_TEXT);
                String sharedSubject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
                if (sharedText != null || sharedSubject != null) {
                    JSONObject payload = new JSONObject();
                    if (sharedText != null) payload.put("text", sharedText);
                    if (sharedSubject != null) payload.put("subject", sharedSubject);
                    NativeHandoffPlugin.addAction(this, "share", "import_text", payload);
                } else {
                    JSONObject payload = new JSONObject();
                    payload.put("error", "Intent.EXTRA_STREAM and EXTRA_TEXT are null");
                    NativeHandoffPlugin.addAction(this, "share", "error", payload);
                }
            }
        } catch (Exception e) {
            try {
                JSONObject payload = new JSONObject();
                payload.put("error", "Exception in handleSendIntent: " + e.getMessage());
                NativeHandoffPlugin.addAction(this, "share", "error", payload);
            } catch (Exception ignored) {}
        }
    }

    private void handleSendMultipleIntent(Intent intent) {
        try {
            ArrayList<Uri> imageUris = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (imageUris != null) {
                JSONArray paths = new JSONArray();
                for (Uri uri : imageUris) {
                    String path = copyUriToCache(uri);
                    if (path != null) {
                        paths.put(path);
                    }
                }
                if (paths.length() > 0) {
                    JSONObject payload = new JSONObject();
                    payload.put("paths", paths);
                    NativeHandoffPlugin.addAction(this, "share", "import_receipt_multiple", payload);
                } else {
                    JSONObject payload = new JSONObject();
                    payload.put("error", "No URIs successfully copied");
                    NativeHandoffPlugin.addAction(this, "share", "error", payload);
                }
            } else {
                JSONObject payload = new JSONObject();
                payload.put("error", "Intent.EXTRA_STREAM list is null");
                NativeHandoffPlugin.addAction(this, "share", "error", payload);
            }
        } catch (Exception e) {
            try {
                JSONObject payload = new JSONObject();
                payload.put("error", "Exception in handleSendMultipleIntent: " + e.getMessage());
                NativeHandoffPlugin.addAction(this, "share", "error", payload);
            } catch (Exception ignored) {}
        }
    }

    private String copyUriToCache(Uri uri) {
        try {
            InputStream in = getContentResolver().openInputStream(uri);
            if (in == null) return null;
            
            // Create a temporary file in the cache directory
            File cacheDir = new File(getCacheDir(), "shared_imports");
            if (!cacheDir.exists()) {
                cacheDir.mkdirs();
            }
            
            String extension = ".jpg"; // Default
            String type = getContentResolver().getType(uri);
            if (type != null) {
                if (type.contains("png")) extension = ".png";
                else if (type.contains("webp")) extension = ".webp";
                else if (type.contains("heic") || type.contains("heif")) extension = ".heic";
            }
            
            File tempFile = new File(cacheDir, UUID.randomUUID().toString() + extension);
            OutputStream out = new FileOutputStream(tempFile);
            
            byte[] buffer = new byte[8192];
            int length;
            while ((length = in.read(buffer)) > 0) {
                out.write(buffer, 0, length);
            }
            
            out.flush();
            out.close();
            in.close();
            
            // For Capacitor 3+, sometimes returning the "file://" URI is safer for Filesystem.readFile
            return "file://" + tempFile.getAbsolutePath();
        } catch (Exception e) {
            e.printStackTrace();
            return null;
        }
    }
}
