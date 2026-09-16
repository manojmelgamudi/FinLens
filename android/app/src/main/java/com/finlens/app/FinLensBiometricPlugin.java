package com.finlens.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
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

import java.security.KeyStore;
import java.util.concurrent.Executor;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "FinLensBiometric")
public class FinLensBiometricPlugin extends Plugin {

    private static final String KEY_NAME = "FinLensBiometricKey";
    private static final String PREF_NAME = "FinLensBiometricPrefs";
    private static final String PREF_CIPHERTEXT = "biometric_ciphertext";
    private static final String PREF_IV = "biometric_iv";

    @PluginMethod
    public void checkCapabilities(PluginCall call) {
        BiometricManager biometricManager = BiometricManager.from(getContext());
        int result = biometricManager.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG);
        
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
        String token = call.getString("token");
        if (token == null || token.isEmpty()) {
            call.reject("Token is required");
            return;
        }

        try {
            generateSecretKey();
            Cipher cipher = getCipher();
            SecretKey secretKey = getSecretKey();
            if (secretKey == null) {
                call.reject("Could not retrieve secret key");
                return;
            }
            cipher.init(Cipher.ENCRYPT_MODE, secretKey);
            BiometricPrompt.CryptoObject cryptoObject = new BiometricPrompt.CryptoObject(cipher);

            getActivity().runOnUiThread(() -> {
                showBiometricPrompt(cryptoObject, "Enable Biometric Unlock", new BiometricCallback() {
                    @Override
                    public void onSuccess(BiometricPrompt.AuthenticationResult result) {
                        try {
                            Cipher authCipher = result.getCryptoObject().getCipher();
                            byte[] encryptedData = authCipher.doFinal(token.getBytes("UTF-8"));
                            byte[] iv = authCipher.getIV();

                            String ciphertextBase64 = Base64.encodeToString(encryptedData, Base64.DEFAULT);
                            String ivBase64 = Base64.encodeToString(iv, Base64.DEFAULT);

                            SharedPreferences prefs = getContext().getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
                            prefs.edit().putString(PREF_CIPHERTEXT, ciphertextBase64)
                                        .putString(PREF_IV, ivBase64).apply();
                            
                            call.resolve();
                        } catch (Exception e) {
                            call.reject("Encryption failed: " + e.getMessage());
                        }
                    }

                    @Override
                    public void onError(String error) {
                        call.reject(error);
                    }
                });
            });

        } catch (Exception e) {
            call.reject("Failed to initialize biometric: " + e.getMessage());
        }
    }

    @PluginMethod
    public void authenticate(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
        String ciphertextBase64 = prefs.getString(PREF_CIPHERTEXT, null);
        String ivBase64 = prefs.getString(PREF_IV, null);

        if (ciphertextBase64 == null || ivBase64 == null) {
            call.reject("NO_DATA");
            return;
        }

        try {
            byte[] iv = Base64.decode(ivBase64, Base64.DEFAULT);
            Cipher cipher = getCipher();
            SecretKey secretKey = getSecretKey();
            if (secretKey == null) {
                call.reject("KEY_INVALIDATED");
                return;
            }
            cipher.init(Cipher.DECRYPT_MODE, secretKey, new GCMParameterSpec(128, iv));
            BiometricPrompt.CryptoObject cryptoObject = new BiometricPrompt.CryptoObject(cipher);

            getActivity().runOnUiThread(() -> {
                showBiometricPrompt(cryptoObject, "Unlock FinLens", new BiometricCallback() {
                    @Override
                    public void onSuccess(BiometricPrompt.AuthenticationResult result) {
                        try {
                            Cipher authCipher = result.getCryptoObject().getCipher();
                            byte[] encryptedData = Base64.decode(ciphertextBase64, Base64.DEFAULT);
                            byte[] decryptedData = authCipher.doFinal(encryptedData);
                            String token = new String(decryptedData, "UTF-8");

                            JSObject ret = new JSObject();
                            ret.put("token", token);
                            call.resolve(ret);
                        } catch (Exception e) {
                            call.reject("Decryption failed: " + e.getMessage());
                        }
                    }

                    @Override
                    public void onError(String error) {
                        call.reject(error);
                    }
                });
            });

        } catch (android.security.keystore.KeyPermanentlyInvalidatedException e) {
            call.reject("KEY_INVALIDATED");
        } catch (Exception e) {
            call.reject("Authentication failed: " + e.getMessage());
        }
    }

    @PluginMethod
    public void disableBiometric(PluginCall call) {
        try {
            SharedPreferences prefs = getContext().getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
            prefs.edit().remove(PREF_CIPHERTEXT).remove(PREF_IV).apply();
            
            KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
            keyStore.load(null);
            if (keyStore.containsAlias(KEY_NAME)) {
                keyStore.deleteEntry(KEY_NAME);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Failed to disable: " + e.getMessage());
        }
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

    private void generateSecretKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
        keyStore.load(null);
        KeyGenerator keyGenerator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        
        KeyGenParameterSpec.Builder builder = new KeyGenParameterSpec.Builder(
                KEY_NAME,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setUserAuthenticationRequired(true);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            builder.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG);
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            builder.setInvalidatedByBiometricEnrollment(true);
        }

        keyGenerator.init(builder.build());
        keyGenerator.generateKey();
    }

    private SecretKey getSecretKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
        keyStore.load(null);
        return ((SecretKey) keyStore.getKey(KEY_NAME, null));
    }

    private Cipher getCipher() throws Exception {
        return Cipher.getInstance(KeyProperties.KEY_ALGORITHM_AES + "/" + KeyProperties.BLOCK_MODE_GCM + "/" + KeyProperties.ENCRYPTION_PADDING_NONE);
    }

    private void showBiometricPrompt(BiometricPrompt.CryptoObject cryptoObject, String title, BiometricCallback callback) {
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
                callback.onSuccess(result);
            }

            @Override
            public void onAuthenticationFailed() {
                super.onAuthenticationFailed();
                // We let BiometricPrompt handle the failed attempts UI natively.
                // It will trigger onAuthenticationError with ERROR_LOCKOUT if too many attempts fail.
            }
        });

        BiometricPrompt.PromptInfo promptInfo = new BiometricPrompt.PromptInfo.Builder()
                .setTitle(title)
                .setSubtitle("Confirm your identity")
                .setNegativeButtonText("Use PIN")
                .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                .build();

        biometricPrompt.authenticate(promptInfo, cryptoObject);
    }

    interface BiometricCallback {
        void onSuccess(BiometricPrompt.AuthenticationResult result);
        void onError(String error);
    }
}
