package com.developkreativity.smartvisionpos;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Java utility class that directly uses Android SharedPreferences for data storage.
 * This class provides a database-like interface using SharedPreferences as the storage backend.
 * 
 * All data is stored as JSON strings in SharedPreferences, which is the standard
 * Android way to persist application data.
 */
public class SharedPreferencesHelper {
    private static final String PREFS_NAME = "SmartVisionPOS_Preferences";
    private static final String KEY_PRODUCTS = "products";
    private static final String KEY_SALES = "sales";
    private static final String KEY_CUSTOMERS = "customers";
    private static final String KEY_MIGRATED = "_migrated_from_localstorage";
    
    private SharedPreferences preferences;
    private SharedPreferences.Editor editor;
    
    public SharedPreferencesHelper(Context context) {
        this.preferences = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        this.editor = preferences.edit();
    }
    
    /**
     * Save products data to SharedPreferences
     */
    public void saveProducts(String productsJson) {
        editor.putString(KEY_PRODUCTS, productsJson);
        editor.apply();
    }
    
    /**
     * Get products data from SharedPreferences
     */
    public String getProducts() {
        return preferences.getString(KEY_PRODUCTS, null);
    }
    
    /**
     * Save sales data to SharedPreferences
     */
    public void saveSales(String salesJson) {
        editor.putString(KEY_SALES, salesJson);
        editor.apply();
    }
    
    /**
     * Get sales data from SharedPreferences
     */
    public String getSales() {
        return preferences.getString(KEY_SALES, null);
    }
    
    /**
     * Save customers data to SharedPreferences
     */
    public void saveCustomers(String customersJson) {
        editor.putString(KEY_CUSTOMERS, customersJson);
        editor.apply();
    }
    
    /**
     * Get customers data from SharedPreferences
     */
    public String getCustomers() {
        return preferences.getString(KEY_CUSTOMERS, null);
    }
    
    /**
     * Clear all data from SharedPreferences
     */
    public void clearAll() {
        editor.clear();
        editor.apply();
    }
    
    /**
     * Check if data has been migrated
     */
    public boolean isMigrated() {
        return preferences.getBoolean(KEY_MIGRATED, false);
    }
    
    /**
     * Mark data as migrated
     */
    public void setMigrated(boolean migrated) {
        editor.putBoolean(KEY_MIGRATED, migrated);
        editor.apply();
    }
    
    /**
     * Get any value by key from SharedPreferences
     */
    public String getValue(String key) {
        return preferences.getString(key, null);
    }
    
    /**
     * Set any value by key in SharedPreferences
     */
    public void setValue(String key, String value) {
        editor.putString(key, value);
        editor.apply();
    }
    
    /**
     * Remove a value by key from SharedPreferences
     */
    public void removeValue(String key) {
        editor.remove(key);
        editor.apply();
    }
}

