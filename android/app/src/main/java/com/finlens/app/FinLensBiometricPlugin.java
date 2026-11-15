package com.finlens.app;

import android.content.Context;
import android.os.Build;
import android.view.WindowManager;

import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.concurrent.Executor;

@CapacitorPlugin(name = "FinLensBiometric")
public class FinLensBiometricPlugin extends Plugin {

    private int getAllowedAuthenticators() {
        return BiometricManager.Authenticators.BIOMETRIC_WEAK | BiometricManager.Authenticators.DEVICE_CREDENTIAL;
    }

    @PluginMethod
    public void checkCapabilities(PluginCall call) {
        BiometricManager biometricManager = BiometricManager.from(getContext());
        int result = biometricManager.canAuthenticate(getAllowedAuthenticators());
        
        JSObject ret = new JSObject();
        if (result == BiometricManager.BIOMETRIC_SUCCESS) {
            ret.put("status", "SUCCESS");
        } else if (result == BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE) {
            ret.put("status", "NO_HARDWARE");
        } else if (result == BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE) {
            ret.put("status", "HW_UNAVAILABLE");
        } else if (result == BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED) {
            ret.put("status", "NONE_ENROLLED");
        } else {
            ret.put("status", "UNSUPPORTED");
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void enableBiometric(PluginCall call) {
        // No crypto needed. Just verify they can authenticate right now
        getActivity().runOnUiThread(() -> {
            showBiometricPrompt("Enable App Lock", new BiometricCallback() {
                @Override
                public void onSuccess() {
                    call.resolve();
                }

                @Override
                public void onError(String error) {
                    call.reject(error);
                }
            });
        });
    }

    @PluginMethod
    public void authenticate(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            showBiometricPrompt("Unlock FinLens", new BiometricCallback() {
                @Override
                public void onSuccess() {
                    JSObject ret = new JSObject();
                    ret.put("token", "unlocked");
                    call.resolve(ret);
                }

                @Override
                public void onError(String error) {
                    call.reject(error);
                }
            });
        });
    }

    @PluginMethod
    public void disableBiometric(PluginCall call) {
        // No state stored natively anymore
        call.resolve();
    }

    @PluginMethod
    public void setPrivacyScreen(PluginCall call) {
        boolean enabled = call.getBoolean("enabled", false);
        getActivity().runOnUiThread(() -> {
            if (enabled) {
                getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            } else {
                getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            }
            call.resolve();
        });
    }

    private void showBiometricPrompt(String title, BiometricCallback callback) {
        Executor executor = ContextCompat.getMainExecutor(getContext());
        BiometricPrompt biometricPrompt = new BiometricPrompt(getActivity(), executor, new BiometricPrompt.AuthenticationCallback() {
            @Override
            public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
                super.onAuthenticationError(errorCode, errString);
                if (errorCode == BiometricPrompt.ERROR_USER_CANCELED || errorCode == BiometricPrompt.ERROR_CANCELED) {
                    callback.onError("CANCELLED");
                } else if (errorCode == BiometricPrompt.ERROR_LOCKOUT || errorCode == BiometricPrompt.ERROR_LOCKOUT_PERMANENT) {
                    callback.onError("LOCKED_OUT");
                } else {
                    callback.onError(errString.toString());
                }
            }

            @Override
            public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                super.onAuthenticationSucceeded(result);
                callback.onSuccess();
            }

            @Override
            public void onAuthenticationFailed() {
                super.onAuthenticationFailed();
            }
        });

        BiometricPrompt.PromptInfo promptInfo = new BiometricPrompt.PromptInfo.Builder()
                .setTitle(title)
                .setSubtitle("Confirm your identity")
                .setAllowedAuthenticators(getAllowedAuthenticators())
                .build();

        biometricPrompt.authenticate(promptInfo);
    }

    interface BiometricCallback {
        void onSuccess();
        void onError(String error);
    }
}
