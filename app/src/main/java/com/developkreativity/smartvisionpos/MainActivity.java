package com.developkreativity.smartvisionpos;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

/**
 * MainActivity for SmartVision POS Android Application
 * 
 * This activity extends BridgeActivity from Capacitor, which loads the web app
 * and provides a bridge between JavaScript and native Android code.
 * 
 * The app uses Android SharedPreferences as its database through the
 * Capacitor Preferences plugin, which is implemented in Java and directly
 * uses Android's SharedPreferences API.
 * 
 * All data persistence (products, sales, customers) is stored in SharedPreferences,
 * which is the standard Android way to persist application data.
 */
public class MainActivity extends BridgeActivity {
    
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        
        // Initialize SharedPreferences helper (optional - can be used for direct Java access)
        // The Capacitor Preferences plugin already uses SharedPreferences under the hood
        SharedPreferencesHelper prefsHelper = new SharedPreferencesHelper(this);
        
        // Example: You can use SharedPreferences directly from Java if needed
        // String products = prefsHelper.getProducts();
        // prefsHelper.saveProducts(jsonString);
    }
}