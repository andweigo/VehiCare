<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Broadcast;
use App\Http\Controllers\Api\VehicleController;
use App\Http\Controllers\Api\VehicleCorrectionRequestController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\NotificationPreferenceController;
use App\Http\Controllers\Api\NhtsaController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\SubscriptionController;
use App\Http\Controllers\Api\VehicleValidationController;
use App\Http\Controllers\Api\FeedbackController;
use App\Http\Controllers\Auth\OtpController;
use App\Http\Controllers\Api\LegalConsentController;
use App\Http\Controllers\Api\AIUsageController;
use App\Http\Controllers\Api\AIAssistantActionController;
use App\Http\Controllers\Api\DiagnosticController;
use App\Http\Controllers\Api\RepairShopController;
use App\Http\Controllers\Api\HistoryController;
use App\Http\Controllers\Api\ChatSessionController;
use App\Http\Controllers\Api\MaintenanceController;
use App\Http\Controllers\Api\RepairController;

try {
    Broadcast::routes(['middleware' => ['auth:sanctum', 'active']]);
} catch (\Throwable $e) {
    \Illuminate\Support\Facades\Log::warning('Broadcast routes registration skipped: ' . $e->getMessage());
}

// Render calls this every 5 seconds: no throttle, because throttling reads and writes the database.
Route::get('/health', function () {
    return response()->json([
        'status' => 'success',
        'message' => 'VehiCare API is running',
    ]);
});

Route::post('/feedback', [FeedbackController::class, 'store'])->middleware('throttle:5,1');

// Gemini-backed validation endpoints (rate-limited against DDoS / quota abuse)
Route::post('/vehicles/validate', [VehicleValidationController::class, 'validate'])
    ->middleware('throttle:api-validation');
Route::get('/models/{modelId}/validated-years', [VehicleValidationController::class, 'getValidatedYears'])
    ->whereNumber('modelId')
    ->middleware('throttle:api-validation');

// Protected Admin API metric endpoint
Route::get('/admin/vehicle-data-quality', [VehicleValidationController::class, 'dataQuality'])
    ->middleware(['auth:sanctum', 'active', 'admin', 'throttle:api-global']);

// Public vehicle catalog & lookup endpoints (DDoS rate-limited + numeric ID validation)
Route::middleware('throttle:api-public')->group(function () {
    Route::get('/vehicles', [VehicleController::class, 'index']);
    Route::get('/vehicle-types', [VehicleController::class, 'types']);
    Route::get('/vehicle-types/{vehicleTypeId}/brands', [VehicleController::class, 'brands'])->whereNumber('vehicleTypeId');
    Route::get('/brands/{brandId}/models', [VehicleController::class, 'models'])->whereNumber('brandId');
    Route::get('/models/{modelId}/years', [VehicleController::class, 'years'])->whereNumber('modelId');
    Route::get('/legal/versions', [LegalConsentController::class, 'versions']);
    Route::get('/repair-shops/nearby', [RepairShopController::class, 'nearby']);

    Route::prefix('nhtsa')->group(function () {
        Route::get('/makes/{type}', [NhtsaController::class, 'makes']);
        Route::get('/models/{make}', [NhtsaController::class, 'models']);
        Route::get('/vin/{vin}', [NhtsaController::class, 'decodeVin']);
    });
});

// Authentication & OTP endpoints (strict brute-force & DDoS throttling)
Route::prefix('auth')->group(function () {
    Route::post('/send-otp', [OtpController::class, 'sendOtp'])->middleware('throttle:10,1');
    Route::post('/verify-otp', [OtpController::class, 'verifyOtp'])->middleware('throttle:15,1');
    Route::post('/resend-otp', [OtpController::class, 'resendOtp'])->middleware('throttle:10,1');
    Route::post('/reset-password', [OtpController::class, 'resetPassword'])->middleware('throttle:5,1');
});

Route::middleware('throttle:api-auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login'])->name('login');
    Route::post('/google-login', [AuthController::class, 'googleLogin']);
    Route::post('/google-register', [AuthController::class, 'googleRegister']);
});

// AI usage & diagnostics (supports both guests and authenticated users; rate-limited)
Route::get('/ai/usage', [AIUsageController::class, 'show'])->middleware('throttle:api-global');
Route::post('/diagnostics', [DiagnosticController::class, 'store'])->middleware('throttle:api-ai');

// Authenticated user API routes (Sanctum + Active Account check + DDoS rate limiting)
Route::middleware(['auth:sanctum', 'active', 'throttle:api-global'])->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user/me', [AuthController::class, 'me']);
    Route::match(['put', 'patch'], '/user', [AuthController::class, 'updateProfile'])->middleware('throttle:api-write');
    Route::post('/user/google-password', [AuthController::class, 'setGooglePassword'])->middleware('throttle:5,1');
    Route::post('/user/change-password', [AuthController::class, 'changePassword'])->middleware('throttle:5,1');
    Route::delete('/user', [AuthController::class, 'destroyAccount'])->middleware('throttle:5,1');

    Route::get('/user/consents/status', [LegalConsentController::class, 'status']);
    Route::post('/user/consents', [LegalConsentController::class, 'accept'])->middleware('throttle:10,1');

    // Vehicles
    Route::post('/vehicles', [VehicleController::class, 'store'])->middleware('throttle:api-write');
    Route::get('/my-vehicles', [VehicleController::class, 'myVehicles']);
    Route::post('/my-vehicles/active', [VehicleController::class, 'setActiveVehicle'])->middleware('throttle:api-write');
    Route::get('/vehicles/{id}', [VehicleController::class, 'show'])->whereNumber('id');
    Route::get('/vehicles/{id}/health', [VehicleController::class, 'health'])->whereNumber('id');
    Route::match(['put', 'patch'], '/vehicles/{id}', [VehicleController::class, 'update'])->whereNumber('id')->middleware('throttle:api-write');
    Route::delete('/vehicles/{id}', [VehicleController::class, 'destroy'])->whereNumber('id')->middleware('throttle:api-write');
    Route::post('/vehicles/{id}/unarchive', [VehicleController::class, 'unarchive'])->whereNumber('id')->middleware('throttle:api-write');

    // Vehicle Correction Requests
    Route::get('/vehicle-correction-requests', [VehicleCorrectionRequestController::class, 'index']);
    Route::get('/my-vehicles/{vehicleId}/correction-request', [VehicleCorrectionRequestController::class, 'forVehicle'])->whereNumber('vehicleId');
    Route::post('/vehicle-correction-requests', [VehicleCorrectionRequestController::class, 'store'])->middleware('throttle:api-write');

    // Notifications & Preferences
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount']);
    Route::patch('/notifications/read-all', [NotificationController::class, 'markAllAsRead']);
    Route::patch('/notifications/{id}/read', [NotificationController::class, 'markAsRead']);
    Route::get('/user/notification-preferences', [NotificationPreferenceController::class, 'show']);
    Route::match(['put', 'patch'], '/user/notification-preferences', [NotificationPreferenceController::class, 'update']);

    // Subscriptions & Payments
    Route::post('/subscription/subscribe', [SubscriptionController::class, 'subscribe'])->middleware('throttle:api-write');
    Route::get('/subscription/status', [SubscriptionController::class, 'status']);
    Route::get('/subscription/payments', [SubscriptionController::class, 'payments']);
    Route::post('/subscription/payments/{id}/cancel', [SubscriptionController::class, 'requestCancellation'])
        ->whereNumber('id')
        ->middleware('throttle:api-write');
    Route::post('/subscription/cancel', [SubscriptionController::class, 'cancelActiveSubscription'])
        ->middleware('throttle:api-write');

    // AI Actions & Diagnostics History
    Route::post('/ai/actions/execute', [AIAssistantActionController::class, 'execute'])->middleware('throttle:api-ai');
    Route::get('/diagnostics', [DiagnosticController::class, 'index']);
    Route::get('/diagnostics/{id}', [DiagnosticController::class, 'show'])->whereNumber('id');
    Route::post('/diagnostics/{id}/resolve', [DiagnosticController::class, 'resolve'])->whereNumber('id')->middleware('throttle:api-write');

    // Unified History & Chat Sessions
    Route::get('/history', [HistoryController::class, 'index']);
    Route::get('/history/{type}/{id}', [HistoryController::class, 'show']);
    Route::get('/chat-sessions', [ChatSessionController::class, 'index']);
    Route::get('/chat-sessions/{id}', [ChatSessionController::class, 'show'])->where('id', '[A-Za-z0-9_-]+');
    Route::post('/chat-sessions', [ChatSessionController::class, 'store'])->middleware('throttle:api-write');
    Route::post('/chat-sessions/{id}/complete', [ChatSessionController::class, 'complete'])->where('id', '[A-Za-z0-9_-]+')->middleware('throttle:api-write');

    // Maintenance & Repairs
    Route::get('/maintenance', [MaintenanceController::class, 'index']);
    Route::post('/maintenance', [MaintenanceController::class, 'store'])->middleware('throttle:api-write');
    Route::get('/maintenance/{id}', [MaintenanceController::class, 'show'])->whereNumber('id');
    Route::match(['put', 'patch'], '/maintenance/{id}', [MaintenanceController::class, 'update'])->whereNumber('id')->middleware('throttle:api-write');
    Route::delete('/maintenance/{id}', [MaintenanceController::class, 'destroy'])->whereNumber('id')->middleware('throttle:api-write');

    Route::get('/repairs', [RepairController::class, 'index']);
    Route::post('/repairs', [RepairController::class, 'store'])->middleware('throttle:api-write');
    Route::get('/repairs/{id}', [RepairController::class, 'show'])->whereNumber('id');
    Route::match(['put', 'patch'], '/repairs/{id}', [RepairController::class, 'update'])->whereNumber('id')->middleware('throttle:api-write');
    Route::delete('/repairs/{id}', [RepairController::class, 'destroy'])->whereNumber('id')->middleware('throttle:api-write');

    // Service Referrals
    Route::post('/service-referrals', [RepairShopController::class, 'createReferral'])->middleware('throttle:api-write');
});
