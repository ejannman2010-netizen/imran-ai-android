plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.imranai.assistant"
    compileSdk = 35
    buildToolsVersion = "35.0.0"

    defaultConfig {
        applicationId = "com.imranai.assistant"
        minSdk = 28 // Android 9+ (Pie hingga Android 15)
        targetSdk = 34 // Dioptimumkan untuk Android 14 (Xiaomi MIUI / HyperOS / Pixel)
        versionCode = 17
        versionName = "2.6.0"

        buildConfigField(
            "String",
            "IMRAN_BACKEND_URL",
            "\"https://ais-pre-nyd2h4r3vatwka55hnq6jp-1019937991973.asia-southeast1.run.app\""
        )
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    // Tiada kebergantungan pihak ketiga diperlukan: menggunakan API rasmi Android Framework.
}
